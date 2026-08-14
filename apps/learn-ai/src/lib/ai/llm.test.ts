import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/observability/ai-tracing", () => ({
  captureAIGeneration: vi.fn(async () => {}),
}));
vi.mock("@/lib/logger", () => ({
  createLogger: () => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}));

import { getAnswer, getAnswerStream } from "@/lib/ai/llm";
import { getLlmConfig } from "@/lib/capability";

const fetchMock = vi.fn();

function requestBody(callIndex = 0): Record<string, unknown> {
  const init = fetchMock.mock.calls[callIndex]?.[1];
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getAnswer request body", () => {
  it("includes max_tokens from LLM_MAX_TOKENS", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ choices: [{ message: { content: "hello" } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const answer = await getAnswer("hi");

    expect(answer).toBe("hello");
    expect(requestBody().max_tokens).toBe(777);
    expect(requestBody().max_tokens).toBe(getLlmConfig().maxTokens);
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
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(sse));
        controller.close();
      },
    });
    fetchMock.mockResolvedValue(
      new Response(stream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      }),
    );

    const chunks: string[] = [];
    for await (const delta of getAnswerStream([
      { role: "user", content: "hi" },
    ])) {
      chunks.push(delta);
    }

    expect(chunks).toEqual(["He", "llo"]);
    expect(requestBody().max_tokens).toBe(777);
    expect(requestBody().stream).toBe(true);
  });
});
