import { z } from "zod";
import { createLogger } from "@/lib/logger";
import { getLlmConfig } from "@/lib/capability";
import { captureAIGeneration } from "@/lib/observability/ai-tracing";

const log = createLogger("llm");

const LLM_TIMEOUT_MS = 30_000;
const LLM_STREAM_TIMEOUT_MS = 120_000;
const LLM_RETRY_BASE_DELAY_MS = 1_000;
const LLM_DEFAULT_MAX_RETRIES = 2;
const LLM_TEMPERATURE = 0.2;

export type ChatMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string };

// OpenAI 兼容的 chat completion 传输 schema。`passthrough` 保留厂商特有字段
// （reasoning、tool calls、logprobs）而不破坏校验。同一形状同时覆盖非流式
// （`message.content`）和流式（`delta.content`）响应；包裹层选择正确分支。
const usageSchema = z
  .object({
    prompt_tokens: z.number().optional(),
    completion_tokens: z.number().optional(),
  })
  .passthrough();

const llmCompletionChunkSchema = z
  .object({
    id: z.string().optional(),
    choices: z
      .array(
        z
          .object({
            delta: z
              .object({ content: z.string().nullable().optional() })
              .passthrough()
              .optional(),
            message: z
              .object({ content: z.string().nullable().optional() })
              .passthrough()
              .optional(),
            finish_reason: z.string().nullable().optional(),
          })
          .passthrough(),
      )
      .optional(),
    usage: usageSchema.nullish(),
  })
  .passthrough();

/** 把配置的 LLM 端点映射为 PostHog provider ID，用于自动计算成本。 */
function deriveProvider(apiUrl: string): string {
  if (apiUrl.includes("deepseek.com")) return "deepseek";
  if (apiUrl.includes("openrouter.ai")) return "openrouter";
  if (apiUrl.includes("anthropic.com")) return "anthropic";
  return "openai-compatible";
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries = LLM_DEFAULT_MAX_RETRIES,
): Promise<Response> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      if (response.status === 429 || response.status === 503) {
        if (attempt < maxRetries) {
          log.warn("Retrying LLM call", {
            attempt: attempt + 1,
            status: response.status,
          });
          await new Promise((r) =>
            setTimeout(r, Math.pow(2, attempt) * LLM_RETRY_BASE_DELAY_MS),
          );
          continue;
        }
      }

      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error("Max retries exceeded");
}

async function getAnswer(
  prompt: string | ChatMessage[],
  options?: { jsonMode?: boolean },
): Promise<string> {
  const { apiKey, apiUrl, modelName, maxTokens } = getLlmConfig();

  if (!apiKey) {
    throw new Error("LLM_API_KEY is not configured. Set it in your .env file.");
  }

  const messages: ChatMessage[] =
    typeof prompt === "string" ? [{ role: "user", content: prompt }] : prompt;

  const body: Record<string, unknown> = {
    model: modelName,
    messages,
    temperature: LLM_TEMPERATURE,
    max_tokens: maxTokens,
    thinking: { type: "disabled" },
  };

  if (options?.jsonMode) {
    body.response_format = { type: "json_object" };
  }

  const startedAt = performance.now();
  try {
    const response = await fetchWithRetry(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`AI API request failed: ${response.status}`);
    }

    const json = await response.json();
    const parsed = llmCompletionChunkSchema.safeParse(json);
    if (!parsed.success) {
      throw new Error(
        `AI API response failed schema validation: ${parsed.error.message}`,
      );
    }
    const data = parsed.data;
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("AI API returned empty response");
    }

    await captureAIGeneration({
      provider: deriveProvider(apiUrl),
      model: modelName,
      baseURL: apiUrl,
      input: messages,
      output: [{ role: "assistant", content }],
      latencySec: (performance.now() - startedAt) / 1000,
      httpStatus: response.status,
      inputTokens: data.usage?.prompt_tokens,
      outputTokens: data.usage?.completion_tokens,
      stopReason: data.choices?.[0]?.finish_reason ?? undefined,
      completionId: data.id,
      modelParameters: {
        temperature: LLM_TEMPERATURE,
        jsonMode: options?.jsonMode ?? false,
      },
    });

    return content.trim();
  } catch (e) {
    await captureAIGeneration({
      provider: deriveProvider(apiUrl),
      model: modelName,
      baseURL: apiUrl,
      input: messages,
      output: null,
      latencySec: (performance.now() - startedAt) / 1000,
      error: e,
      modelParameters: {
        temperature: LLM_TEMPERATURE,
        jsonMode: options?.jsonMode ?? false,
      },
    });
    throw e;
  }
}

/** `getAnswer` 的流式变体——从 DeepSeek SSE 响应中 yield 增量 content delta（`data: [DONE]` 终止）。无重试：流中途重试需要重发整个请求。 */
async function* getAnswerStream(
  messages: ChatMessage[],
): AsyncGenerator<string> {
  const { apiKey, apiUrl, modelName, maxTokens } = getLlmConfig();

  if (!apiKey) {
    throw new Error("LLM_API_KEY is not configured. Set it in your .env file.");
  }

  const body: Record<string, unknown> = {
    model: modelName,
    messages,
    temperature: LLM_TEMPERATURE,
    max_tokens: maxTokens,
    thinking: { type: "disabled" },
    stream: true,
    // 必需：让 DeepSeek 在最后一块里发出 token 用量，用于成本追踪。
    stream_options: { include_usage: true },
  };

  const startedAt = performance.now();
  let firstTokenAt: number | null = null;
  let fullOutput = "";
  let usage: { prompt_tokens?: number; completion_tokens?: number } | null =
    null;
  let completionId: string | undefined;
  let lastFinishReason: string | undefined;

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(LLM_STREAM_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`AI API streaming request failed: ${response.status}`);
    }
    if (!response.body) {
      throw new Error("AI API returned no stream body");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let newlineIdx: number;
        while ((newlineIdx = buffer.indexOf("\n\n")) !== -1) {
          const rawEvent = buffer.slice(0, newlineIdx);
          buffer = buffer.slice(newlineIdx + 2);

          for (const line of rawEvent.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") continue;
            if (!data) continue;

            try {
              const parsed = llmCompletionChunkSchema.safeParse(
                JSON.parse(data),
              );
              if (!parsed.success) continue;
              const chunk = parsed.data;
              if (chunk.id) completionId = chunk.id;
              if (chunk.usage) usage = chunk.usage;
              const content = chunk.choices?.[0]?.delta?.content;
              if (content) {
                if (firstTokenAt === null) firstTokenAt = performance.now();
                fullOutput += content;
                yield content;
              }
              if (chunk.choices?.[0]?.finish_reason) {
                lastFinishReason = chunk.choices[0].finish_reason;
              }
            } catch (e) {
              log.debug("Skipping malformed SSE chunk", { error: String(e) });
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    await captureAIGeneration({
      provider: deriveProvider(apiUrl),
      model: modelName,
      baseURL: apiUrl,
      input: messages,
      output: [{ role: "assistant", content: fullOutput }],
      latencySec: (performance.now() - startedAt) / 1000,
      timeToFirstTokenSec:
        firstTokenAt !== null ? (firstTokenAt - startedAt) / 1000 : undefined,
      streamed: true,
      inputTokens: usage?.prompt_tokens,
      outputTokens: usage?.completion_tokens,
      stopReason: lastFinishReason,
      completionId,
      modelParameters: { temperature: LLM_TEMPERATURE },
    });
  } catch (e) {
    await captureAIGeneration({
      provider: deriveProvider(apiUrl),
      model: modelName,
      baseURL: apiUrl,
      input: messages,
      output: fullOutput ? [{ role: "assistant", content: fullOutput }] : null,
      latencySec: (performance.now() - startedAt) / 1000,
      timeToFirstTokenSec:
        firstTokenAt !== null ? (firstTokenAt - startedAt) / 1000 : undefined,
      streamed: true,
      error: e,
      modelParameters: { temperature: LLM_TEMPERATURE },
    });
    throw e;
  }
}

export { getAnswer, getAnswerStream };
