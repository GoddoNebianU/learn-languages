import { describe, it, expect, beforeEach } from "bun:test";
import { createLlmClient } from "../orchestrators/llm";
import type { LlmConfig } from "../orchestrators/llm";
import type { FetchLike } from "../fetch";
import { fakeLogger, fakeTracing } from "./helpers";

const config: LlmConfig = {
  apiKey: "test-key",
  apiUrl: "https://llm.test/v1/chat/completions",
  modelName: "test-model",
  maxTokens: 777,
};

let calls: Array<{ input: string | URL | Request; init?: RequestInit }> = [];
let nextResponse: () => Promise<Response>;

const fakeFetch: FetchLike = async (input, init) => {
  calls.push({ input, init });
  return nextResponse();
};

function requestBody(callIndex = 0): Record<string, unknown> {
  const init = calls[callIndex]?.init;
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
}

beforeEach(() => {
  calls = [];
  nextResponse = async () =>
    new Response(
      JSON.stringify({ choices: [{ message: { content: "hello" } }] }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
});

function client() {
  return createLlmClient({
    config,
    logger: fakeLogger(),
    tracing: fakeTracing(),
    fetch: fakeFetch,
  });
}

describe("getAnswer request body", () => {
  it("includes max_tokens from LLM_MAX_TOKENS", async () => {
    const answer = await client().getAnswer("hi");

    expect(answer).toBe("hello");
    expect(requestBody().max_tokens).toBe(777);
    expect(requestBody().max_tokens).toBe(config.maxTokens);
  });
});

describe("getAnswerStream request body", () => {
  it("includes max_tokens and yields SSE deltas", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"He"}}]}',
      "",
      'data: {"choices":[{"delta":{"content":"llo"}}]}',
      "",
      "data: [DONE]",
      "",
    ].join("\n");
    nextResponse = async () => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(sse));
          controller.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      });
    };

    const chunks: string[] = [];
    for await (const delta of client().getAnswerStream([
      { role: "user", content: "hi" },
    ])) {
      chunks.push(delta);
    }

    expect(chunks).toEqual(["He", "llo"]);
    expect(requestBody().max_tokens).toBe(777);
    expect(requestBody().stream).toBe(true);
  });
});
