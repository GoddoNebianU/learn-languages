import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/capability", () => ({
  getRateLimitConfig: () => ({ dailyLimit: 3 }),
}));
vi.mock("@/modules/rate-limit/rate-limit-repository", () => ({
  repoCountAiActionsSince: vi.fn(async () => 2),
}));

import {
  AI_ACTIONS,
  checkRateLimit,
} from "@/modules/rate-limit/rate-limit-service";
import { repoCountAiActionsSince } from "@/modules/rate-limit/rate-limit-repository";

describe("AI_ACTIONS", () => {
  it("includes explain.text so explain calls count toward the daily limit", () => {
    expect(AI_ACTIONS).toContain("explain.text");
  });
});

describe("checkRateLimit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("counts explain.text in the daily usage query", async () => {
    const rl = await checkRateLimit("user-1");
    expect(rl).toEqual({ allowed: true, used: 2, limit: 3 });
    expect(repoCountAiActionsSince).toHaveBeenCalledWith(
      "user-1",
      expect.any(Date),
      expect.arrayContaining(["explain.text"]),
    );
  });
});
