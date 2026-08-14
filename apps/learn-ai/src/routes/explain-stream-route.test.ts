import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: { activityLog: { groupBy: vi.fn(async () => []) } },
}));
vi.mock("@/modules/translator-service", () => ({
  serviceTranslateText: vi.fn(),
  serviceGenIPA: vi.fn(),
  serviceGenLanguage: vi.fn(),
}));
vi.mock("@/lib/ai/dictionary/orchestrator", () => ({
  executeDictionaryLookup: vi.fn(),
}));
vi.mock("@/lib/ai/tts", () => ({ ttsExecutor: vi.fn() }));
vi.mock("@/lib/ai/explain/orchestrator", () => ({
  streamExplainText: vi.fn(),
}));
vi.mock("@/modules/ai-cache/ai-cache-service", () => ({
  getCached: vi.fn(async () => null),
  setCached: vi.fn(async () => {}),
  normalizeText: (text: string) =>
    text.trim().toLowerCase().replace(/\s+/g, " "),
}));
vi.mock("@/modules/rate-limit/rate-limit-service", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true, used: 0, limit: 3000 })),
  rateLimitMessage: (used: number, limit: number) =>
    `Daily AI limit reached (${used}/${limit}). Cached results still available.`,
}));
vi.mock("@/modules/activity/activity-service", () => ({
  logActivity: vi.fn(async () => {}),
}));
vi.mock("@/lib/observability/ai-tracing", () => ({
  startAITrace: () => "trace-test",
  runInAITrace: (
    _traceId: string,
    _operation: string,
    _userId: string,
    fn: () => Promise<unknown>,
  ) => fn(),
}));
vi.mock("@/lib/logger", () => ({
  createLogger: () => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}));

import { aiRoutes } from "@/routes/index";
import { getCached } from "@/modules/ai-cache/ai-cache-service";
import { checkRateLimit } from "@/modules/rate-limit/rate-limit-service";
import { streamExplainText } from "@/lib/ai/explain/orchestrator";

const LIMITED = { allowed: false, used: 3000, limit: 3000 };

function postExplain(
  body: Record<string, unknown>,
): Promise<Response> | Response {
  return aiRoutes.request("/explain/stream", {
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
    vi.clearAllMocks();
  });

  it("serves a cache hit to a rate-limited user via SSE", async () => {
    vi.mocked(getCached).mockResolvedValue("cached explain text");
    vi.mocked(checkRateLimit).mockResolvedValue(LIMITED);

    const res = await postExplain({});

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/event-stream");
    const body = await res.text();
    expect(body).toContain('{"delta":"cached explain text"}');
    expect(body).toContain('{"done":true}');
    expect(streamExplainText).not.toHaveBeenCalled();
  });

  it("returns 429 when the user is limited and the cache misses", async () => {
    vi.mocked(getCached).mockResolvedValue(null);
    vi.mocked(checkRateLimit).mockResolvedValue(LIMITED);

    const res = await postExplain({});

    expect(res.status).toBe(429);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain("Daily AI limit reached");
    expect(streamExplainText).not.toHaveBeenCalled();
  });

  it("skips the cache and applies the limit when forceRefresh is set", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(LIMITED);

    const res = await postExplain({ forceRefresh: true });

    expect(getCached).not.toHaveBeenCalled();
    expect(res.status).toBe(429);
  });
});
