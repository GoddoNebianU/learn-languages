"use server";

import { createLogger } from "@/lib/logger";
import { getServices, getLlmConfig } from "@/lib/capability";

const log = createLogger("llm");

const LLM_TIMEOUT_MS = 30_000;
const LLM_RETRY_BASE_DELAY_MS = 1_000;
const LLM_DEFAULT_MAX_RETRIES = 2;
const LLM_TEMPERATURE = 0.2;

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

async function getAnswer(prompt: string | Array<
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string }
>, options?: { jsonMode?: boolean }): Promise<string> {
  const services = await getServices();
  const { apiKey, apiUrl, modelName } = getLlmConfig(services);

  if (!apiKey) {
    throw new Error("LLM API key is not configured. Set it in SystemConfig services.");
  }

  const messages: Array<
    | { role: "system"; content: string }
    | { role: "user"; content: string }
    | { role: "assistant"; content: string }
  > = typeof prompt === "string" ? [{ role: "user", content: prompt }] : prompt;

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

export { getAnswer };
