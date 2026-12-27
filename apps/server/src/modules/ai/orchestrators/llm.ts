import { z } from "zod";
import type { Logger } from "@/lib/logger";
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

const content = z.object({ content: z.string().nullish() });
const completion = z.object({
  choices: z.array(
    z.object({ message: content.optional(), delta: content.optional() }),
  ),
});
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
  fetch?: FetchLike;
}

export function createLlmClient(options: LlmClientOptions): LlmClient {
  const { config, logger } = options;
  const fetchImpl = options.fetch ?? fetch;

  async function request(
    messages: ChatMessage[],
    stream: boolean,
    jsonMode = false,
  ) {
    const body = JSON.stringify({
      model: config.modelName,
      messages,
      temperature: LLM_TEMPERATURE,
      max_tokens: config.maxTokens,
      thinking: { type: "disabled" },
      stream,
      response_format: jsonMode ? { type: "json_object" } : undefined,
    });
    for (let attempt = 0; ; attempt++) {
      const response = await fetchImpl(config.apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body,
        signal: AbortSignal.timeout(
          stream ? LLM_STREAM_TIMEOUT_MS : LLM_TIMEOUT_MS,
        ),
      });
      if (response.ok) return response;
      await response.body?.cancel();
      if (
        attempt >= LLM_DEFAULT_MAX_RETRIES ||
        ![429, 503].includes(response.status)
      )
        throw new Error(`AI API request failed: ${response.status}`);
      logger.warn("Retrying LLM request", {
        attempt: attempt + 1,
        status: response.status,
      });
      await Bun.sleep(2 ** attempt * LLM_RETRY_BASE_DELAY_MS);
    }
  }
  async function getAnswer(
    prompt: string | ChatMessage[],
    options?: { jsonMode?: boolean },
  ) {
    const response = await request(
      typeof prompt === "string" ? [{ role: "user", content: prompt }] : prompt,
      false,
      options?.jsonMode,
    );
    const answer = completion
      .parse(await response.json())
      .choices[0]?.message?.content?.trim();
    if (!answer) throw new Error("AI API returned empty response");
    return answer;
  }
  async function* getAnswerStream(messages: ChatMessage[]) {
    const response = await request(messages, true);
    if (!response.body) throw new Error("AI API returned no stream body");
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
    let pending = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        const lines = (pending + (value ?? "")).split("\n");
        pending = done ? "" : (lines.pop() ?? "");
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") return;
          if (!data) continue;
          const delta = completion.parse(JSON.parse(data)).choices[0]?.delta
            ?.content;
          if (delta) yield delta;
        }
        if (done) return;
      }
    } finally {
      await reader.cancel();
    }
  }
  return { getAnswer, getAnswerStream };
}
