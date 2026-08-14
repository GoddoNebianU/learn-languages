import {
  getCached,
  setCached,
  normalizeText,
} from "@/modules/ai-cache/ai-cache-service";
import type { AiOperation } from "@/modules/ai-cache/ai-cache-schemas";
import {
  checkRateLimit,
  rateLimitMessage,
} from "@/modules/rate-limit/rate-limit-service";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import { createLogger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import { AIGatewayError } from "@lernu/infra-tooling/ai-contracts";
import { startAITrace, runInAITrace } from "@/lib/observability/ai-tracing";
import type { ZodType } from "zod";

export { AIGatewayError } from "@lernu/infra-tooling/ai-contracts";

const log = createLogger("ai-gateway");

const ACTIVITY_MAP: Record<string, string> = {
  translate: ACTIVITY_ACTIONS.TRANSLATOR.TRANSLATE,
  dictionary: ACTIVITY_ACTIONS.DICTIONARY.LOOKUP,
  tts: ACTIVITY_ACTIONS.TTS.SYNTHESIZE,
  ipa: ACTIVITY_ACTIONS.TRANSLATOR.GEN_IPA,
  language: ACTIVITY_ACTIONS.TRANSLATOR.GEN_LANGUAGE,
  explain: ACTIVITY_ACTIONS.EXPLAIN.TEXT,
};

/**
 * AI 网关管线（服务端）：缓存命中 → 限流 → 执行 → 写缓存 → 审计。
 *
 * 认证由调用方（learn-languages）完成，userId 显式传入；本服务不解析 cookie。
 */
export async function runAiOperation<T>(
  operation: AiOperation,
  rawParams: Record<string, string>,
  forceRefresh: boolean,
  userId: string,
  executor: () => Promise<T>,
  schema?: ZodType<T>,
): Promise<T> {
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawParams)) {
    params[k] = k.includes("text") || k.includes("Text") ? normalizeText(v) : v;
  }

  if (!forceRefresh) {
    const cached = await getCached<T>(operation, params, schema);
    if (cached !== null) {
      log.debug("Cache hit", { operation });
      return cached;
    }
  }

  const rl = await checkRateLimit(userId);
  if (!rl.allowed) {
    log.warn("Rate limited", {
      userId,
      operation,
      used: rl.used,
      limit: rl.limit,
    });
    throw new AIGatewayError(
      rateLimitMessage(rl.used, rl.limit),
      "RATE_LIMITED",
    );
  }

  let result: T;
  try {
    const traceId = startAITrace(operation, userId);
    result = await runInAITrace(traceId, operation, userId, executor);
  } catch (e) {
    log.error("AI executor failed", { operation, error: errorMessage(e) });
    throw e;
  }

  // 校验失败的结果绝不入缓存（缓存会放大一次坏输出 90 天），也绝不返回给调用方。
  if (schema) {
    const parsed = schema.safeParse(result);
    if (!parsed.success) {
      log.error("AI output failed validation", {
        operation,
        issues: parsed.error.issues,
      });
      throw new AIGatewayError("AI output failed validation", "UPSTREAM_ERROR");
    }
    result = parsed.data;
  }

  await setCached(operation, params, result);

  const activityAction = ACTIVITY_MAP[operation] ?? "ai." + operation;
  await logActivity({
    userId,
    action: activityAction,
    entityType: operation,
    metadata: params,
  }).catch((e) => {
    log.warn("Failed to log AI activity", {
      operation,
      error: errorMessage(e),
    });
  });

  return result;
}
