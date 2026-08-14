import { getCurrentUserId } from "@/modules/shared/action-utils";
import { createLogger } from "@/lib/logger";
import { AUTH_ERROR_CODE } from "@/lib/auth-error";
import { serverEnv } from "@/lib/env";
import { AIGatewayError, type AiOperation } from "@lernu/infra-tooling/ai-contracts";

export type { AiOperation } from "@lernu/infra-tooling/ai-contracts";
export { AIGatewayError } from "@lernu/infra-tooling/ai-contracts";

const log = createLogger("ai-gateway");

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
  if (res.status === 401) {
    const body = await res.json().catch(() => null);
    throw new AIGatewayError(body?.error ?? "Unauthorized", "UNAUTHORIZED");
  }
  if (res.status === 400) {
    const body = await res.json().catch(() => null);
    throw new AIGatewayError(body?.error ?? "Bad request", "BAD_REQUEST");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    log.error("AI service error", { operation, status: res.status, error: body?.error });
    throw new AIGatewayError(body?.error ?? "AI request failed", "UPSTREAM_ERROR");
  }

  const data = await res.json().catch(() => null);
  return (data?.output ?? null) as T;
}

/**
 * AI 用量 + per-action 统计（learn-ai 数据源；profile 页的翻译/查词计数用）。
 * 服务不可用时抛错，调用方降级。
 */
export async function getAiUserStats(
  userId: string
): Promise<{ used: number; limit: number; actions: Record<string, number> }> {
  const res = await fetch(
    `${serverEnv.AI_SERVICE_URL}/api/ai/usage?userId=${encodeURIComponent(userId)}`,
    { headers: { Authorization: `Bearer ${serverEnv.AI_SERVICE_SECRET}` } }
  );
  if (!res.ok) throw new Error("AI stats unavailable");
  const data = await res.json().catch(() => null);
  return {
    used: data?.used ?? 0,
    limit: data?.limit ?? 0,
    actions: data?.actions ?? {},
  };
}
