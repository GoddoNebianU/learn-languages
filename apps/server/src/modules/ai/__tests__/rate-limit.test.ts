import { describe, it, expect } from "bun:test";
import { AI_ACTIONS, createRateLimitService } from "../rate-limit/service";
import type { RateLimitRepository } from "../rate-limit/repository";

describe("AI_ACTIONS", () => {
  it("includes explain.text so explain calls count toward the daily limit", () => {
    expect(AI_ACTIONS).toContain("explain.text");
  });
});

describe("checkRateLimit", () => {
  it("counts explain.text in the daily usage query", async () => {
    const calls: Array<{
      userId: string;
      since: Date;
      actions: string[];
    }> = [];
    const repository: RateLimitRepository = {
      async countAiActionsSince(userId, since, actions) {
        calls.push({ userId, since, actions });
        return 2;
      },
    };
    const service = createRateLimitService({
      repository,
      dailyLimit: 3,
      now: () => new Date("2026-01-01T12:00:00Z"),
    });

    const status = await service.checkRateLimit("user-1");

    expect(status).toEqual({ allowed: true, used: 2, limit: 3 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.userId).toBe("user-1");
    expect(calls[0]?.since).toBeInstanceOf(Date);
    expect(calls[0]?.actions).toContain("explain.text");
  });
});
