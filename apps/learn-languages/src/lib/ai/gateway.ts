import { getCurrentUserId } from "@/modules/shared/action-utils";
import { createLogger } from "@/lib/logger";
import { AUTH_ERROR_CODE } from "@/lib/auth-error";
import { ExpectedError } from "@/lib/errors";
import { serverEnv } from "@/lib/env";

const log = createLogger("ai-gateway");

export type AiOperation = "translate" | "dictionary" | "ipa" | "language" | "tts" | "explain";

export class AIGatewayError extends ExpectedError {
  constructor(
    message: string,
    public code: typeof AUTH_ERROR_CODE | "RATE_LIMITED" | "SERVICE_UNAVAILABLE"
  ) {
    super(message);
    this.name = "AIGatewayError";
  }
}

/**
 * callAI —— AI 网关 HTTP 客户端（learn-ai 独立服务）。
 *
 * 认证在本端（session cookie）完成；AI 执行 / 缓存 / 限流 / 审计全部在
 * learn-ai 服务端。签名保持 operation + params + forceRefresh，调用方零感知。
 */
export async function callAI<T = unknown>(
  operation: AiOperation,
  rawParams: Record<string, unknown>,
  forceRefresh: boolean
): Promise<T> {
  const userId = await getCurrentUserId();
  if (!userId) throw new AIGatewayError("Unauthorized", AUTH_ERROR_CODE);

  let res: Response;
  try {
    res = await fetch(`${serverEnv.AI_SERVICE_URL}/api/ai/${operation}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serverEnv.AI_SERVICE_SECRET}`,
      },
      body: JSON.stringify({ input: rawParams, forceRefresh, userId }),
    });
  } catch (e) {
    log.error("AI service unreachable", { operation, error: String(e) });
    throw new AIGatewayError("AI service unavailable", "SERVICE_UNAVAILABLE");
  }

  if (res.status === 429) {
    const body = await res.json().catch(() => null);
    throw new AIGatewayError(body?.error ?? "Daily AI limit reached", "RATE_LIMITED");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    log.error("AI service error", { operation, status: res.status, error: body?.error });
    throw new AIGatewayError(body?.error ?? "AI request failed", "SERVICE_UNAVAILABLE");
  }

  const data = await res.json().catch(() => null);
  return (data?.output ?? null) as T;
}
