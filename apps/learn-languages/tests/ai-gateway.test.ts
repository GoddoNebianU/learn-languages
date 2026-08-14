import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/modules/shared/action-utils", () => ({
  getCurrentUserId: vi.fn(async () => "user-1"),
}));
vi.mock("@/lib/env", () => ({
  serverEnv: {
    AI_SERVICE_URL: "http://ai.test",
    AI_SERVICE_SECRET: "test-secret",
  },
}));
vi.mock("@/lib/logger", () => ({
  createLogger: () => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}));

import { callAI } from "@/lib/ai/gateway";
import { withActionErrorHandling } from "@/lib/action-result";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { AIGatewayError, type AIGatewayErrorCode } from "@lernu/infra-tooling/ai-contracts";
import { ValidateError } from "@/lib/errors";

const fetchMock = vi.fn();

function aiResponse(status: number): Response {
  return new Response(JSON.stringify({ error: "boom" }), { status });
}

async function caughtCode(status: number): Promise<AIGatewayErrorCode> {
  try {
    await callAI("translate", {}, false);
    throw new Error(`expected callAI to throw for status ${status}`);
  } catch (e) {
    if (!(e instanceof AIGatewayError)) throw e;
    return e.code;
  }
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.mocked(getCurrentUserId).mockResolvedValue("user-1");
});

describe("callAI status → error code mapping", () => {
  it("maps 400 to BAD_REQUEST", async () => {
    fetchMock.mockResolvedValue(aiResponse(400));
    expect(await caughtCode(400)).toBe("BAD_REQUEST");
  });

  it("maps 401 to UNAUTHORIZED", async () => {
    fetchMock.mockResolvedValue(aiResponse(401));
    expect(await caughtCode(401)).toBe("UNAUTHORIZED");
  });

  it("maps 429 to RATE_LIMITED", async () => {
    fetchMock.mockResolvedValue(aiResponse(429));
    expect(await caughtCode(429)).toBe("RATE_LIMITED");
  });

  it("maps 500 (other non-OK) to UPSTREAM_ERROR", async () => {
    fetchMock.mockResolvedValue(aiResponse(500));
    expect(await caughtCode(500)).toBe("UPSTREAM_ERROR");
  });

  it("maps network failure to SERVICE_UNAVAILABLE", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));
    expect(await caughtCode(0)).toBe("SERVICE_UNAVAILABLE");
  });

  it("maps local missing session to UNAUTHORIZED without calling the service", async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null);
    await expect(callAI("translate", {}, false)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns the output field on success", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ output: { value: "ok" } }), { status: 200 })
    );
    await expect(callAI("translate", {}, false)).resolves.toEqual({
      value: "ok",
    });
  });
});

describe("withActionErrorHandling code passthrough", () => {
  it("copies a string code from the caught error onto the result", async () => {
    const result = await withActionErrorHandling<{
      success: boolean;
      message: string;
      code?: string;
    }>(async () => {
      throw new AIGatewayError("Daily AI limit reached (3000/3000)", "RATE_LIMITED");
    }, "test-label");

    expect(result).toEqual({
      success: false,
      message: "Daily AI limit reached (3000/3000)",
      code: "RATE_LIMITED",
    });
  });

  it("omits code for expected errors without one", async () => {
    const result = await withActionErrorHandling<{
      success: boolean;
      message: string;
      code?: string;
    }>(async () => {
      throw new ValidateError("invalid input");
    }, "test-label");

    expect(result).toEqual({ success: false, message: "invalid input" });
  });

  it("masks unexpected errors with the fallback message", async () => {
    const result = await withActionErrorHandling<{
      success: boolean;
      message: string;
    }>(
      async () => {
        throw new Error("internal detail");
      },
      "test-label",
      "Custom fallback"
    );

    expect(result).toEqual({ success: false, message: "Custom fallback" });
  });
});
