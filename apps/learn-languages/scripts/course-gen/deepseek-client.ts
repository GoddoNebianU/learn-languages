import { Agent, fetch } from "undici";

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";
const MODEL = "deepseek-v4-flash";
const MAX_RETRIES = 3;
const TIMEOUT_NO_THINK = 120_000;
const TIMEOUT_THINK = 600_000;
const RETRY_BASE_DELAY_MS = 1_000;

const PRICE_INPUT_HIT = 0.02;
const PRICE_INPUT_MISS = 1.0;
const PRICE_OUTPUT = 2.0;

const PRO_PRICE_INPUT_HIT = 0.025;
const PRO_PRICE_INPUT_MISS = 3.0;
const PRO_PRICE_OUTPUT = 6.0;

const agent = new Agent({
  connections: 200,
  connectTimeout: 60_000,
  connect: { timeout: 60_000 },
  keepAliveTimeout: 30_000,
  keepAliveMaxTimeout: 60_000,
  headersTimeout: 600_000,
  bodyTimeout: 600_000,
});

if (!DEEPSEEK_API_KEY) {
  throw new Error("DEEPSEEK_API_KEY env var is required");
}

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type TokenUsage = {
  prompt_tokens: number;
  completion_tokens: number;
  prompt_cache_hit_tokens: number;
  prompt_cache_miss_tokens: number;
};

export type DeepSeekResult = {
  content: string;
  usage: TokenUsage;
};

let _cost = 0;
let _promptTokens = 0;
let _completionTokens = 0;

export function getCostReport() {
  return { promptTokens: _promptTokens, completionTokens: _completionTokens, costCNY: _cost };
}

function trackUsage(usage: TokenUsage, isPro: boolean) {
  const hit = isPro ? PRO_PRICE_INPUT_HIT : PRICE_INPUT_HIT;
  const miss = isPro ? PRO_PRICE_INPUT_MISS : PRICE_INPUT_MISS;
  const out = isPro ? PRO_PRICE_OUTPUT : PRICE_OUTPUT;
  _promptTokens += usage.prompt_tokens;
  _completionTokens += usage.completion_tokens;
  _cost += (usage.prompt_cache_hit_tokens * hit + usage.prompt_cache_miss_tokens * miss + usage.completion_tokens * out) / 1_000_000;
}

export async function callDeepSeek(
  messages: ChatMessage[],
  options: { jsonMode?: boolean; temperature?: number; thinking?: boolean; model?: string; reasoningEffort?: "high" | "max" } = {},
): Promise<DeepSeekResult> {
  const model = options.model ?? MODEL;
  const isPro = model.includes("pro");
  const thinking = options.thinking ?? false;
  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: options.temperature ?? 0.3,
    thinking: thinking
      ? { type: "enabled", ...(options.reasoningEffort ? { reasoning_effort: options.reasoningEffort } : {}) }
      : { type: "disabled" },
  };

  if (options.jsonMode) {
    body.response_format = { type: "json_object" };
  }

  const timeoutMs = thinking ? TIMEOUT_THINK : TIMEOUT_NO_THINK;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(DEEPSEEK_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
        dispatcher: agent,
      });

      if (response.status === 429 || response.status === 503) {
        if (attempt < MAX_RETRIES) {
          const delay = Math.pow(2, attempt) * RETRY_BASE_DELAY_MS;
          console.log(`  [deepseek] rate limited, retry ${attempt + 1} in ${delay}ms`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`DeepSeek API ${response.status}: ${text}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: TokenUsage;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("Empty API response");

      const usage: TokenUsage = {
        prompt_tokens: data.usage?.prompt_tokens ?? 0,
        completion_tokens: data.usage?.completion_tokens ?? 0,
        prompt_cache_hit_tokens: data.usage?.prompt_cache_hit_tokens ?? 0,
        prompt_cache_miss_tokens: data.usage?.prompt_cache_miss_tokens ?? 0,
      };
      trackUsage(usage, isPro);

      return { content: content.trim(), usage };
    } catch (error) {
      if (attempt < MAX_RETRIES) {
        const delay = Math.pow(2, attempt) * RETRY_BASE_DELAY_MS;
        console.log(`  [deepseek] error, retry ${attempt + 1} in ${delay}ms: ${error instanceof Error ? error.message : error}`);
        if (error instanceof Error && error.cause) {
          console.log(`  [deepseek] cause: ${JSON.stringify(error.cause, Object.getOwnPropertyNames(error.cause))}`);
        }
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error("Max retries exceeded");
}

export function stripMarkdownJson(content: string): string {
  const match = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  return match ? match[1].trim() : content;
}

export function printCost(label: string) {
  const r = getCostReport();
  console.log(`\n${label}:`);
  console.log(`  Tokens: ${r.promptTokens.toLocaleString()} prompt + ${r.completionTokens.toLocaleString()} completion`);
  console.log(`  Cost: ¥${r.costCNY.toFixed(4)}`);
}

export async function critiqueAndRevise(
  content: string,
  critiquePrompt: string,
): Promise<string> {
  const { content: critique } = await callDeepSeek(
    [
      { role: "system", content: "你是一位严格的语言教学审查专家。请逐一指出问题，不要修改内容。" },
      { role: "user", content: `${critiquePrompt}\n\n${content}` },
    ],
    { thinking: true, reasoningEffort: "high", temperature: 0.3 },
  );

  const { content: revised } = await callDeepSeek(
    [
      { role: "system", content: "你是一位语言教材编写专家。根据审查意见改进内容，只返回 JSON。" },
      {
        role: "user",
        content: `根据以下审查意见改进课程内容。保留原有 JSON 格式和所有字段，只返回改进后的 JSON，不要其他文字。\n\n审查意见：\n${critique}\n\n原始内容：\n${content}`,
      },
    ],
    { jsonMode: true, thinking: false, temperature: 0.3 },
  );

  return revised;
}
