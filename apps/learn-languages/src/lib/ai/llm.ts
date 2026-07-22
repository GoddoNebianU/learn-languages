import { createLogger } from "@/lib/logger";
import { getServices, getLlmConfig } from "@/lib/capability";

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

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries = LLM_DEFAULT_MAX_RETRIES
): Promise<Response> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

    try {
      const response = await fetch(url, { ...options, signal: controller.signal });

      if (response.status === 429 || response.status === 503) {
        if (attempt < maxRetries) {
          log.warn("Retrying LLM call", { attempt: attempt + 1, status: response.status });
          await new Promise((r) => setTimeout(r, Math.pow(2, attempt) * LLM_RETRY_BASE_DELAY_MS));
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

async function getAnswer(prompt: string | ChatMessage[], options?: { jsonMode?: boolean }): Promise<string> {
  const services = await getServices();
  const { apiKey, apiUrl, modelName } = getLlmConfig(services);

  if (!apiKey) {
    throw new Error("LLM API key is not configured. Set it in SystemConfig services.");
  }

  const messages: ChatMessage[] = typeof prompt === "string" ? [{ role: "user", content: prompt }] : prompt;

  const body: Record<string, unknown> = {
    model: modelName,
    messages,
    temperature: LLM_TEMPERATURE,
    thinking: { type: "disabled" },
  };

  if (options?.jsonMode) {
    body.response_format = { type: "json_object" };
  }

  const response = await fetchWithRetry(
      apiUrl,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
      }
    );

    if (!response.ok) {
      throw new Error(`AI API request failed: ${response.status}`);
    }

    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("AI API returned empty response");
    }

    return content.trim();
  }

/** Streaming variant of `getAnswer` — yields incremental content deltas from the DeepSeek SSE response (`data: [DONE]` terminates). No retry: a mid-stream retry would need to re-send the entire request. */
async function* getAnswerStream(messages: ChatMessage[]): AsyncGenerator<string> {
  const services = await getServices();
  const { apiKey, apiUrl, modelName } = getLlmConfig(services);

  if (!apiKey) {
    throw new Error("LLM API key is not configured. Set it in SystemConfig services.");
  }

  const body: Record<string, unknown> = {
    model: modelName,
    messages,
    temperature: LLM_TEMPERATURE,
    thinking: { type: "disabled" },
    stream: true,
  };

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(LLM_STREAM_TIMEOUT_MS),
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
          if (data === "[DONE]") return;
          if (!data) continue;

          try {
            const parsed = JSON.parse(data) as {
              choices?: Array<{ delta?: { content?: string | null } }>;
            };
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) yield content;
          } catch {
            // skip malformed/keep-alive chunks
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export { getAnswer, getAnswerStream };