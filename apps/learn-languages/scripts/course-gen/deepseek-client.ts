import { Agent, fetch } from "undici";

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";
const MODEL = "deepseek-v4-flash";
const MAX_RETRIES = 3;
const TIMEOUT_NO_THINK = 60_000;
const TIMEOUT_THINK = 180_000;
const RETRY_BASE_DELAY_MS = 1_000;

const PRICE_INPUT_HIT = 0.02;
const PRICE_INPUT_MISS = 1.0;
const PRICE_OUTPUT = 2.0;

const agent = new Agent({
  connections: 100,
  connectTimeout: 60_000,
  connect: { timeout: 60_000 },
  keepAliveTimeout: 30_000,
  keepAliveMaxTimeout: 60_000,
  headersTimeout: 120_000,
  bodyTimeout: 120_000,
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

function trackUsage(usage: TokenUsage) {
  _promptTokens += usage.prompt_tokens;
  _completionTokens += usage.completion_tokens;
  _cost +=
    (usage.prompt_cache_hit_tokens * PRICE_INPUT_HIT +
      usage.prompt_cache_miss_tokens * PRICE_INPUT_MISS +
      usage.completion_tokens * PRICE_OUTPUT) /
    1_000_000;
}

export async function callDeepSeek(
  messages: ChatMessage[],
  options: { jsonMode?: boolean; temperature?: number; thinking?: boolean } = {},
): Promise<DeepSeekResult> {
  const thinking = options.thinking ?? false;
  const body: Record<string, unknown> = {
    model: MODEL,
    messages,
    temperature: options.temperature ?? 0.3,
    thinking: { type: thinking ? "enabled" : "disabled" },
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
      trackUsage(usage);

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
