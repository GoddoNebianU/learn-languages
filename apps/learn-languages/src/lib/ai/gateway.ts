import { getCurrentUserId } from "@/modules/shared/action-utils";
import { getCached, setCached, normalizeText } from "@/modules/ai-cache/ai-cache-service";
import type { AiOperation } from "@/modules/ai-cache/ai-cache-schemas";
import { checkRateLimit, rateLimitMessage } from "@/modules/rate-limit/rate-limit-service";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import { createLogger } from "@/lib/logger";
import { AUTH_ERROR_CODE } from "@/lib/auth-error";
import { ExpectedError, errorMessage } from "@/lib/errors";
import { startAITrace, runInAITrace } from "@/lib/observability/ai-tracing";
import type { ZodType } from "zod";

const log = createLogger("ai-gateway");

const ACTIVITY_MAP: Record<string, string> = {
  translate: ACTIVITY_ACTIONS.TRANSLATOR.TRANSLATE,
  dictionary: ACTIVITY_ACTIONS.DICTIONARY.LOOKUP,
  tts: ACTIVITY_ACTIONS.TTS.SYNTHESIZE,
  ipa: ACTIVITY_ACTIONS.TRANSLATOR.GEN_IPA,
  language: ACTIVITY_ACTIONS.TRANSLATOR.GEN_LANGUAGE,
  explain: ACTIVITY_ACTIONS.EXPLAIN.TEXT,
};

export class AIGatewayError extends ExpectedError {
  constructor(
    message: string,
    public code: typeof AUTH_ERROR_CODE | "RATE_LIMITED",
  ) {
    super(message);
    this.name = "AIGatewayError";
  }
}

export async function callAI<T>(
  operation: AiOperation,
  rawParams: Record<string, string>,
  forceRefresh: boolean,
  executor: () => Promise<T>,
  userId?: string,
  schema?: ZodType<T>,
): Promise<T> {
  const resolvedUserId = userId ?? (await getCurrentUserId());
  if (!resolvedUserId) throw new AIGatewayError("Unauthorized", AUTH_ERROR_CODE);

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

  const rl = await checkRateLimit(resolvedUserId);
  if (!rl.allowed) {
    log.warn("Rate limited", { userId: resolvedUserId, operation, used: rl.used, limit: rl.limit });
    throw new AIGatewayError(rateLimitMessage(rl.used, rl.limit), "RATE_LIMITED");
  }

  let result: T;
  try {
    // Wrap executor in an AI trace context so nested getAnswer()/TTS calls
    // pick up the traceId via AsyncLocalStorage — avoids threading traceId
    // through every call site's signature.
    const traceId = startAITrace(operation, resolvedUserId);
    result = await runInAITrace(traceId, operation, resolvedUserId, executor);
  } catch (e) {
    log.error("AI executor failed", { operation, error: errorMessage(e) });
    throw e;
  }

  await setCached(operation, params, result);

  const activityAction = ACTIVITY_MAP[operation] ?? `ai.${operation}`;
  await logActivity({
    userId: resolvedUserId,
    action: activityAction,
    entityType: operation,
    metadata: params,
  }).catch((e) => {
    log.warn("Failed to log AI activity", { operation, error: errorMessage(e) });
  });

  return result;
}
