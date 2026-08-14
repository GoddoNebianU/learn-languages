import { describe, it, expect, vi, beforeEach } from "vitest";
import { z } from "zod";

vi.mock("@/modules/ai-cache/ai-cache-service", () => ({
  getCached: vi.fn(async () => null),
  setCached: vi.fn(async () => {}),
  normalizeText: (text: string) =>
    text.trim().toLowerCase().replace(/\s+/g, " "),
}));
vi.mock("@/modules/rate-limit/rate-limit-service", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true, used: 0, limit: 3000 })),
  rateLimitMessage: () => "limited",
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

import { runAiOperation } from "@/lib/ai/gateway";
import { setCached } from "@/modules/ai-cache/ai-cache-service";
import { AIGatewayError } from "@lernu/infra-tooling/ai-contracts";

// executor 的运行时输出可能违反其静态类型（LLM 上游），因此用 ZodType<unknown>
// 模拟 routes 里 getOperationSchema() 的调用形态。
const schema: z.ZodType<unknown> = z.object({ value: z.string() });

describe("runAiOperation fresh-output validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns and caches the parsed data when output is valid", async () => {
    const result = await runAiOperation<unknown>(
      "translate",
      { sourceText: "hi" },
      false,
      "user-1",
      async () => ({ value: "ok" }),
      schema,
    );

    expect(result).toEqual({ value: "ok" });
    expect(setCached).toHaveBeenCalledWith("translate", expect.anything(), {
      value: "ok",
    });
  });

  it("rejects with UPSTREAM_ERROR and never caches invalid output", async () => {
    await expect(
      runAiOperation<unknown>(
        "translate",
        { sourceText: "hi" },
        false,
        "user-1",
        async () => ({ value: 42 }),
        schema,
      ),
    ).rejects.toMatchObject({
      message: "AI output failed validation",
      code: "UPSTREAM_ERROR",
    });

    expect(setCached).not.toHaveBeenCalled();
  });

  it("throws an AIGatewayError for invalid output", async () => {
    const promise = runAiOperation<unknown>(
      "translate",
      { sourceText: "hi" },
      false,
      "user-1",
      async () => "not an object",
      schema,
    );

    await expect(promise).rejects.toBeInstanceOf(AIGatewayError);
  });
});
