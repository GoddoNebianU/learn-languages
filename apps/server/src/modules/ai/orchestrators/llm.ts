import { z } from "zod";
import type { Logger } from "@/lib/logger";
import type { AiTracing } from "../observability/tracing";
import type { FetchLike } from "../fetch";

const LLM_TIMEOUT_MS = 30_000;
const LLM_STREAM_TIMEOUT_MS = 120_000;
const LLM_RETRY_BASE_DELAY_MS = 1_000;
const LLM_DEFAULT_MAX_RETRIES = 2;
const LLM_TEMPERATURE = 0.2;

export type ChatMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string };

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

function deriveProvider(apiUrl: string): string {
  if (apiUrl.includes("deepseek.com")) return "deepseek";
  if (apiUrl.includes("openrouter.ai")) return "openrouter";
  if (apiUrl.includes("anthropic.com")) return "anthropic";
  return "openai-compatible";
}

export interface LlmConfig {
  apiKey: string;
  apiUrl: string;
  modelName: string;
  maxTokens: number;
}

export interface LlmClient {
  getAnswer(
    prompt: string | ChatMessage[],
    options?: { jsonMode?: boolean },
  ): Promise<string>;
  getAnswerStream(messages: ChatMessage[]): AsyncGenerator<string>;
}

export interface LlmClientOptions {
  config: LlmConfig;
  logger: Logger;
  tracing: AiTracing;
  fetch?: FetchLike;
}

export function createLlmClient(options: LlmClientOptions): LlmClient {
  const { config, logger, tracing } = options;
  const fetchImpl = options.fetch ?? fetch;

  async function fetchWithRetry(
    url: string,
    init: RequestInit,
    maxRetries = LLM_DEFAULT_MAX_RETRIES,
  ): Promise<Response> {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

      try {
        const response = await fetchImpl(url, {
          ...init,
          signal: controller.signal,
        });

        if (response.status === 429 || response.status === 503) {
          if (attempt < maxRetries) {
            logger.warn("Retrying LLM call", {
              attempt: attempt + 1,
              status: response.status,
            });
            await new Promise((resolve) =>
              setTimeout(
                resolve,
                Math.pow(2, attempt) * LLM_RETRY_BASE_DELAY_MS,
              ),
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
    requestOptions?: { jsonMode?: boolean },
  ): Promise<string> {
    const { apiKey, apiUrl, modelName, maxTokens } = config;

    if (!apiKey) {
      throw new Error(
        "LLM_API_KEY is not configured. Set it in your .env file.",
      );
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

    if (requestOptions?.jsonMode) {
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

      await tracing.captureGeneration({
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
          jsonMode: requestOptions?.jsonMode ?? false,
        },
      });

      return content.trim();
    } catch (error) {
      await tracing.captureGeneration({
        provider: deriveProvider(apiUrl),
        model: modelName,
        baseURL: apiUrl,
        input: messages,
        output: null,
        latencySec: (performance.now() - startedAt) / 1000,
        error,
        modelParameters: {
          temperature: LLM_TEMPERATURE,
          jsonMode: requestOptions?.jsonMode ?? false,
        },
      });
      throw error;
    }
  }

  async function* getAnswerStream(
    messages: ChatMessage[],
  ): AsyncGenerator<string> {
    const { apiKey, apiUrl, modelName, maxTokens } = config;

    if (!apiKey) {
      throw new Error(
        "LLM_API_KEY is not configured. Set it in your .env file.",
      );
    }

    const body: Record<string, unknown> = {
      model: modelName,
      messages,
      temperature: LLM_TEMPERATURE,
      max_tokens: maxTokens,
      thinking: { type: "disabled" },
      stream: true,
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
      const response = await fetchImpl(apiUrl, {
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
                  if (firstTokenAt === null) {
                    firstTokenAt = performance.now();
                  }
                  fullOutput += content;
                  yield content;
                }
                if (chunk.choices?.[0]?.finish_reason) {
                  lastFinishReason = chunk.choices[0].finish_reason;
                }
              } catch (error) {
                logger.debug("Skipping malformed SSE chunk", {
                  error: String(error),
                });
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      await tracing.captureGeneration({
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
    } catch (error) {
      await tracing.captureGeneration({
        provider: deriveProvider(apiUrl),
        model: modelName,
        baseURL: apiUrl,
        input: messages,
        output: fullOutput
          ? [{ role: "assistant", content: fullOutput }]
          : null,
        latencySec: (performance.now() - startedAt) / 1000,
        timeToFirstTokenSec:
          firstTokenAt !== null ? (firstTokenAt - startedAt) / 1000 : undefined,
        streamed: true,
        error,
        modelParameters: { temperature: LLM_TEMPERATURE },
      });
      throw error;
    }
  }

  return { getAnswer, getAnswerStream };
}
