/**
 * DeepSeek LLM adapter(OpenAI 兼容)—— LlmPort 的实现。
 *
 * 职责:并发阀门(将结构性扇出与 API 真实并发上限解耦)、思考模式、
 * 以 CNY 计的成本追踪(按模型档位 × 北京时间峰/谷 × 缓存命中/未命中分别计价)。
 * 环境变量在构造时读取(缺失立即抛错),不再有 import 期副作用。
 */
import OpenAI from "openai";
import type { ChatCompletionCreateParamsNonStreaming } from "openai/resources/chat/completions";
import type { CompletionUsage } from "openai/resources/completions";
import type { ChatMessage, LlmCallOptions, LlmPort } from "./ports";

export interface DeepSeekOptions {
  apiKey: string;
  /** 同时在途请求数上限。DeepSeek 在 >20-25 并发在途时丢连接,默认 15。 */
  maxInflight?: number;
}

const DEFAULT_MODEL = "deepseek-flash";

type ThinkingSpec = {
  type: "enabled" | "disabled";
  reasoning_effort?: "high" | "max";
};
type DeepSeekCreateParams = ChatCompletionCreateParamsNonStreaming & {
  thinking: ThinkingSpec;
};

// CNY / 百万 token。价目来源(2026-09-10 起):https://api-docs.deepseek.com/zh-cn/quick_start/pricing
// 高峰 = 北京时间周一至周五 09:00-12:00、14:00-18:00(法定节假日应为空闲价;
// 此处不含节假日表——节假日只会让估算偏高,不会偏低)。
interface PriceTable {
  inputHit: number;
  inputMiss: number;
  output: number;
}

const FLASH_OFF_PEAK: PriceTable = {
  inputHit: 0.02,
  inputMiss: 1.0,
  output: 4.0,
};
const FLASH_PEAK: PriceTable = { inputHit: 0.04, inputMiss: 2.0, output: 8.0 };
const PRO_OFF_PEAK: PriceTable = {
  inputHit: 0.15,
  inputMiss: 4.5,
  output: 13.5,
};
const PRO_PEAK: PriceTable = { inputHit: 0.3, inputMiss: 9.0, output: 27.0 };

function isBeijingPeakHour(now = new Date()): boolean {
  const beijing = new Date(now.getTime() + 8 * 3_600_000); // UTC+8,无夏令时
  const day = beijing.getUTCDay();
  if (day === 0 || day === 6) return false;
  const hour = beijing.getUTCHours();
  return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18);
}

interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  prompt_cache_hit_tokens: number;
  prompt_cache_miss_tokens: number;
}

export class DeepSeekLlm implements LlmPort {
  private readonly client: OpenAI;
  private readonly maxInflight: number;
  private inflight = 0;
  private readonly waiters: Array<() => void> = [];
  private promptTokens = 0;
  private completionTokens = 0;
  private costCNY = 0;

  constructor(options: DeepSeekOptions) {
    this.client = new OpenAI({
      apiKey: options.apiKey,
      baseURL: "https://api.deepseek.com",
      maxRetries: 5,
      timeout: 600_000,
    });
    this.maxInflight = options.maxInflight ?? 15;
  }

  async call(
    messages: ChatMessage[],
    options: LlmCallOptions = {},
  ): Promise<{ content: string }> {
    const model = options.model ?? DEFAULT_MODEL;
    const isPro = model.includes("pro");
    const thinking = options.thinking ?? false;
    const thinkingSpec: ThinkingSpec = thinking
      ? {
          type: "enabled",
          ...(options.reasoningEffort
            ? { reasoning_effort: options.reasoningEffort }
            : {}),
        }
      : { type: "disabled" };

    const params: DeepSeekCreateParams = {
      model,
      messages,
      temperature: options.temperature ?? 0.3,
      thinking: thinkingSpec,
      ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
    };

    const completion = await this.withConcurrency(() =>
      this.client.chat.completions.create(params),
    );
    const choice = completion.choices?.[0];
    const content = choice?.message?.content;
    if (!content) {
      const reasoning = (
        choice?.message as { reasoning_content?: string } | undefined
      )?.reasoning_content;
      const finish = choice?.finish_reason ?? "unknown";
      const hint = reasoning
        ? ` — model spent the completion budget on reasoning_content (finish=${finish}); set thinking:false or raise max_tokens`
        : ` (finish=${finish})`;
      throw new Error(`Empty API response${hint}`);
    }
    this.trackUsage(this.extractUsage(completion.usage), isPro);
    return { content: content.trim() };
  }

  costReport(): {
    promptTokens: number;
    completionTokens: number;
    costCNY: number;
  } {
    return {
      promptTokens: this.promptTokens,
      completionTokens: this.completionTokens,
      costCNY: this.costCNY,
    };
  }

  private extractUsage(raw: CompletionUsage | undefined): TokenUsage {
    const ext = raw as CompletionUsage & {
      prompt_cache_hit_tokens?: number;
      prompt_cache_miss_tokens?: number;
    };
    return {
      prompt_tokens: raw?.prompt_tokens ?? 0,
      completion_tokens: raw?.completion_tokens ?? 0,
      prompt_cache_hit_tokens:
        ext?.prompt_cache_hit_tokens ??
        ext?.prompt_tokens_details?.cached_tokens ??
        0,
      prompt_cache_miss_tokens:
        ext?.prompt_cache_miss_tokens ??
        (raw?.prompt_tokens ?? 0) - (ext?.prompt_cache_hit_tokens ?? 0),
    };
  }

  private trackUsage(usage: TokenUsage, isPro: boolean): void {
    const price = isPro
      ? isBeijingPeakHour()
        ? PRO_PEAK
        : PRO_OFF_PEAK
      : isBeijingPeakHour()
        ? FLASH_PEAK
        : FLASH_OFF_PEAK;
    this.promptTokens += usage.prompt_tokens;
    this.completionTokens += usage.completion_tokens;
    this.costCNY +=
      (usage.prompt_cache_hit_tokens * price.inputHit +
        usage.prompt_cache_miss_tokens * price.inputMiss +
        usage.completion_tokens * price.output) /
      1_000_000;
  }

  private async withConcurrency<T>(fn: () => Promise<T>): Promise<T> {
    while (this.inflight >= this.maxInflight) {
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    }
    this.inflight++;
    try {
      return await fn();
    } finally {
      this.inflight--;
      const next = this.waiters.shift();
      if (next) next();
    }
  }
}

export function createDeepSeekLlmFromEnv(): DeepSeekLlm {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey)
    throw new Error("DEEPSEEK_API_KEY env var is required (see .env.example)");
  const maxInflight = Number(process.env.DEEPSEEK_MAX_INFLIGHT ?? 15);
  if (!Number.isSafeInteger(maxInflight) || maxInflight < 1)
    throw new Error("Invalid DEEPSEEK_MAX_INFLIGHT");
  return new DeepSeekLlm({ apiKey, maxInflight });
}
