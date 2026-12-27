import { describe, it, expect } from "bun:test";
import { z } from "zod";
import { createAiGateway } from "../gateway";
import { AIGatewayError } from "../contracts";
import type { AiCache } from "../cache/service";
import type { RateLimitService } from "../rate-limit/service";
import type { ActivityLogger } from "../activity/service";
import { fakeLogger } from "./helpers";

const schema: z.ZodType<unknown> = z.object({ value: z.string() });

function setup(hit?: unknown) {
  const writes: Array<{
    operation: string;
    params: Record<string, string>;
    output: unknown;
  }> = [];
  const cache: AiCache = {
    async getCached<T>(): Promise<T | null> {
      return hit === undefined ? null : (hit as T);
    },
    async setCached<T>(
      operation: string,
      params: Record<string, string>,
      output: T,
    ): Promise<void> {
      writes.push({ operation, params, output });
    },
  };
  const rateLimit: RateLimitService = {
    checkRateLimit: async () => ({ allowed: true, used: 0, limit: 3000 }),
    rateLimitMessage: () => "limited",
  };
  const activity: ActivityLogger = {
    logActivity: async () => {},
  };

  return {
    writes,
    gateway: createAiGateway({
      cache,
      rateLimit,
      activity,
      logger: fakeLogger(),
    }),
  };
}

describe("runAiOperation fresh-output validation", () => {
  it("returns and caches the parsed data when output is valid", async () => {
    const { gateway, writes } = setup();

    const result = await gateway.runAiOperation<unknown>(
      "translate",
      { sourceText: "hi" },
      false,
      "user-1",
      async () => ({ value: "ok" }),
      schema,
    );

    expect(result).toEqual({ value: "ok" });
    expect(writes).toHaveLength(1);
    expect(writes[0]?.operation).toBe("translate");
    expect(writes[0]?.output).toEqual({ value: "ok" });
  });

  it("rejects with UPSTREAM_ERROR and never caches invalid output", async () => {
    const { gateway, writes } = setup();

    await expect(
      gateway.runAiOperation<unknown>(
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

    expect(writes).toHaveLength(0);
  });

  it("throws an AIGatewayError for invalid output", async () => {
    const { gateway } = setup();

    const promise = gateway.runAiOperation<unknown>(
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

it("regenerates speech only when requested", async () => {
  const { gateway, writes } = setup({ value: "cached" });
  const run = (refresh: boolean) =>
    gateway.runAiOperation(
      "tts",
      { text: "Hello", voice: "female" },
      refresh,
      "reader",
      async () => ({ value: "new" }),
      schema,
    );
  expect(await run(false)).toEqual({ value: "cached" });
  expect(await run(true)).toEqual({ value: "new" });
  expect(writes).toHaveLength(1);
});
