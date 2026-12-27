import { Hono } from "hono";
import type { AppVariables } from "@/types";
import { describe, it, expect, beforeEach } from "bun:test";
import { createAiRoutes } from "../routes";
import type { AiCache } from "../cache/service";
import type { RateLimitService, RateLimitStatus } from "../rate-limit/service";
const LIMITED: RateLimitStatus = { allowed: false, used: 3000, limit: 3000 };

let cached: string | null = null;
let getCachedCalls = 0;
let streamCalls = 0;
let limitStatus: RateLimitStatus = LIMITED;

const cache: AiCache = {
  async getCached<T>(): Promise<T | null> {
    getCachedCalls++;
    return cached === null ? null : (cached as T);
  },
  async setCached() {},
};

const rateLimit: RateLimitService = {
  checkRateLimit: async () => limitStatus,
  rateLimitMessage: (used, limit) =>
    `Daily AI limit reached (${used}/${limit}). Cached results still available.`,
};

async function* fakeStream(): AsyncGenerator<string> {
  streamCalls++;
  yield "generated";
}

function postExplain(
  body: Record<string, unknown>,
  reader: string | null = "user-1",
) {
  const app = new Hono<{ Variables: AppVariables }>();
  app.use("*", async (c, next) => {
    if (reader) c.set("userId", reader);
    await next();
  });
  app.route(
    "/",
    createAiRoutes({
      cache,
      rateLimit,
      activity: { async logActivity() {} },
      services: { streamExplainText: fakeStream },
    }),
  );
  return app.request("/explain/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: "hello world",
      queryLang: "en",
      definitionLang: "zh",
      forceRefresh: false,
      userId: "user-1",
      ...body,
    }),
  });
}

describe("POST /explain/stream ordering (cache before rate limit)", () => {
  beforeEach(() => {
    cached = null;
    getCachedCalls = 0;
    streamCalls = 0;
    limitStatus = LIMITED;
  });

  it("serves a cache hit to a rate-limited user via SSE", async () => {
    cached = "cached explain text";

    const response = await postExplain({});

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    const body = await response.text();
    expect(body).toContain('{"delta":"cached explain text"}');
    expect(body).toContain('{"done":true}');
    expect(streamCalls).toBe(0);
  });

  it("returns 429 when the user is limited and the cache misses", async () => {
    const response = await postExplain({});

    expect(response.status).toBe(429);
    const body = (await response.json()) as { error: string };
    expect(body.error).toContain("Daily AI limit reached");
    expect(streamCalls).toBe(0);
  });

  it("skips the cache and applies the limit when forceRefresh is set", async () => {
    cached = "cached explain text";

    const response = await postExplain({ forceRefresh: true });

    expect(getCachedCalls).toBe(0);
    expect(response.status).toBe(429);
  });
});

it("rejects a body identity without a session", async () => {
  expect((await postExplain({ userId: "other" }, null)).status).toBe(401);
});
