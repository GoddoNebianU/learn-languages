/**
 * DeepSeek LLM client (OpenAI-compatible).
 *
 * Generic across generation pipelines — knows nothing about courses, library
 * articles, or any specific domain. Shared by scripts/course-gen and
 * scripts/library-gen.
 *
 * Features:
 *   - Concurrency valve (DEEPSEEK_MAX_INFLIGHT) decouples structural fan-out
 *     from DeepSeek's real ~20-25 concurrent in-flight ceiling.
 *   - Thinking-mode support (pro+thinking burns budget on reasoning_content;
 *     callers opt in explicitly).
 *   - Cost tracking in CNY (separate hit/miss cache pricing for pro vs base).
 *   - critiqueAndRevise: generic 2-call pattern (critique with pro+thinking,
 *     then revise with jsonMode).
 *
 * Env: DEEPSEEK_API_KEY (required, throws at module load if absent).
 */
import OpenAI from "openai";
import type { ChatCompletionCreateParamsNonStreaming } from "openai/resources/chat/completions";
import type { CompletionUsage } from "openai/resources/completions";

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEFAULT_MODEL = "deepseek-v4-pro";

if (!DEEPSEEK_API_KEY) {
  throw new Error("DEEPSEEK_API_KEY env var is required");
}

const client = new OpenAI({
  apiKey: DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
  maxRetries: 5,
  timeout: 600_000,
});

/**
 * Concurrency valve: caps the number of DeepSeek requests in flight at once.
 *
 * DeepSeek's rate limit (500/min for pro) is a sustained-throughput limit, NOT
 * a concurrent-in-flight limit — empirically the endpoint drops queued
 * connections above ~20–25 simultaneous in-flight requests. This semaphore
 * decouples a script's structural parallelism from the API's real concurrency
 * ceiling, so callers can fan out freely while the client self-throttles.
 */
const MAX_INFLIGHT = parseInt(process.env.DEEPSEEK_MAX_INFLIGHT ?? "15", 10);
let inflight = 0;
const waiters: Array<() => void> = [];

async function withConcurrency<T>(fn: () => Promise<T>): Promise<T> {
  while (inflight >= MAX_INFLIGHT) await new Promise<void>((resolve) => waiters.push(resolve));
  inflight++;
  try {
    return await fn();
  } finally {
    inflight--;
    const next = waiters.shift();
    if (next) next();
  }
}

export function getInflightStats() {
  return { inflight, maxInflight: MAX_INFLIGHT, queued: waiters.length };
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type DeepSeekResult = { content: string; usage: TokenUsage };
export type TokenUsage = {
  prompt_tokens: number;
  completion_tokens: number;
  prompt_cache_hit_tokens: number;
  prompt_cache_miss_tokens: number;
};

export type CallOptions = {
  jsonMode?: boolean;
  temperature?: number;
  thinking?: boolean;
  model?: string;
  reasoningEffort?: "high" | "max";
};

type ThinkingSpec = { type: "enabled" | "disabled"; reasoning_effort?: "high" | "max" };
type DeepSeekCreateParams = ChatCompletionCreateParamsNonStreaming & { thinking: ThinkingSpec };

const PRICE_INPUT_HIT = 0.02;
const PRICE_INPUT_MISS = 1.0;
const PRICE_OUTPUT = 2.0;
const PRO_PRICE_INPUT_HIT = 0.025;
const PRO_PRICE_INPUT_MISS = 3.0;
const PRO_PRICE_OUTPUT = 6.0;

let _cost = 0;
let _promptTokens = 0;
let _completionTokens = 0;

export function getCostReport() {
  return { promptTokens: _promptTokens, completionTokens: _completionTokens, costCNY: _cost };
}

function extractUsage(raw: CompletionUsage | undefined): TokenUsage {
  const ext = raw as CompletionUsage & {
    prompt_cache_hit_tokens?: number;
    prompt_cache_miss_tokens?: number;
  };
  return {
    prompt_tokens: raw?.prompt_tokens ?? 0,
    completion_tokens: raw?.completion_tokens ?? 0,
    prompt_cache_hit_tokens:
      ext?.prompt_cache_hit_tokens ?? ext?.prompt_tokens_details?.cached_tokens ?? 0,
    prompt_cache_miss_tokens:
      ext?.prompt_cache_miss_tokens ??
      (raw?.prompt_tokens ?? 0) - (ext?.prompt_cache_hit_tokens ?? 0),
  };
}

function trackUsage(usage: TokenUsage, isPro: boolean) {
  const hit = isPro ? PRO_PRICE_INPUT_HIT : PRICE_INPUT_HIT;
  const miss = isPro ? PRO_PRICE_INPUT_MISS : PRICE_INPUT_MISS;
  const out = isPro ? PRO_PRICE_OUTPUT : PRICE_OUTPUT;
  _promptTokens += usage.prompt_tokens;
  _completionTokens += usage.completion_tokens;
  _cost +=
    (usage.prompt_cache_hit_tokens * hit +
      usage.prompt_cache_miss_tokens * miss +
      usage.completion_tokens * out) /
    1_000_000;
}

export async function callDeepSeek(
  messages: ChatMessage[],
  options: CallOptions = {}
): Promise<DeepSeekResult> {
  const model = options.model ?? DEFAULT_MODEL;
  const isPro = model.includes("pro");
  const thinking = options.thinking ?? false;
  const thinkingSpec: ThinkingSpec = thinking
    ? {
        type: "enabled",
        ...(options.reasoningEffort ? { reasoning_effort: options.reasoningEffort } : {}),
      }
    : { type: "disabled" };

  const params: DeepSeekCreateParams = {
    model,
    messages,
    temperature: options.temperature ?? 0.3,
    thinking: thinkingSpec,
    ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
  };

  const completion = await withConcurrency(() => client.chat.completions.create(params));
  const choice = completion.choices?.[0];
  const content = choice?.message?.content;
  if (!content) {
    const reasoning = (choice?.message as { reasoning_content?: string } | undefined)
      ?.reasoning_content;
    const finish = choice?.finish_reason ?? "unknown";
    const hint = reasoning
      ? ` — model spent the completion budget on reasoning_content (finish=${finish}); set thinking:false or raise max_tokens`
      : ` (finish=${finish})`;
    throw new Error(`Empty API response${hint}`);
  }
  const usage = extractUsage(completion.usage);
  trackUsage(usage, isPro);
  return { content: content.trim(), usage };
}

export function stripMarkdownJson(content: string): string {
  const match = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  return match ? match[1].trim() : content;
}

export function printCost(label: string) {
  const r = getCostReport();
  console.log(`\n${label}:`);
  console.log(
    `  Tokens: ${r.promptTokens.toLocaleString()} prompt + ${r.completionTokens.toLocaleString()} completion`
  );
  console.log(`  Cost: ¥${r.costCNY.toFixed(4)}`);
}

export async function critiqueAndRevise(content: string, critiquePrompt: string): Promise<string> {
  const { content: critique } = await callDeepSeek(
    [
      { role: "system", content: "你是一位严格的语言教学审查专家。请逐一指出问题，不要修改内容。" },
      { role: "user", content: `${critiquePrompt}\n\n${content}` },
    ],
    { model: "deepseek-v4-pro", thinking: true, reasoningEffort: "high", temperature: 0.3 }
  );

  const { content: revised } = await callDeepSeek(
    [
      { role: "system", content: "你是一位语言教材编写专家。根据审查意见改进内容，只返回 JSON。" },
      {
        role: "user",
        content: `根据以下审查意见改进内容。保留原有 JSON 格式和所有字段，只返回改进后的 JSON，不要其他文字。\n\n审查意见：\n${critique}\n\n原始内容：\n${content}`,
      },
    ],
    { jsonMode: true, temperature: 0.3 }
  );

  return revised;
}
