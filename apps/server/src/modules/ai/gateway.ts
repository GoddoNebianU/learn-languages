import type { ZodType } from "zod";
import type { Logger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import type { AiOperation } from "./contracts";
import { AIGatewayError } from "./contracts";
import type { AiCache } from "./cache/service";
import type { RateLimitService } from "./rate-limit/service";
import type { ActivityLogger } from "./activity/service";
import { ACTIVITY_ACTIONS } from "./activity/constants";
import type { AiTracing } from "./observability/tracing";

export { AIGatewayError } from "./contracts";

const ACTIVITY_MAP: Record<string, string> = {
  translate: ACTIVITY_ACTIONS.TRANSLATOR.TRANSLATE,
  dictionary: ACTIVITY_ACTIONS.DICTIONARY.LOOKUP,
  tts: ACTIVITY_ACTIONS.TTS.SYNTHESIZE,
  ipa: ACTIVITY_ACTIONS.TRANSLATOR.GEN_IPA,
  language: ACTIVITY_ACTIONS.TRANSLATOR.GEN_LANGUAGE,
  explain: ACTIVITY_ACTIONS.EXPLAIN.TEXT,
};

export interface AiGateway {
  runAiOperation<T>(
    operation: AiOperation,
    rawParams: Record<string, string>,
    forceRefresh: boolean,
    userId: string,
    executor: () => Promise<T>,
    schema?: ZodType<T>,
  ): Promise<T>;
}

export interface AiGatewayOptions {
  cache: AiCache;
  rateLimit: RateLimitService;
  activity: ActivityLogger;
  tracing: AiTracing;
  logger: Logger;
}

export function createAiGateway(options: AiGatewayOptions): AiGateway {
  const { cache, rateLimit, activity, tracing, logger } = options;

  return {
    async runAiOperation<T>(
      operation: AiOperation,
      rawParams: Record<string, string>,
      forceRefresh: boolean,
      userId: string,
      executor: () => Promise<T>,
      schema?: ZodType<T>,
    ): Promise<T> {
      const params: Record<string, string> = {};
      for (const [key, value] of Object.entries(rawParams)) {
        params[key] =
          key.includes("text") || key.includes("Text")
            ? cache.normalizeText(value)
            : value;
      }

      if (!forceRefresh) {
        const cached = await cache.getCached<T>(operation, params, schema);
        if (cached !== null) {
          logger.debug("Cache hit", { operation });
          return cached;
        }
      }

      const status = await rateLimit.checkRateLimit(userId);
      if (!status.allowed) {
        logger.warn("Rate limited", {
          userId,
          operation,
          used: status.used,
          limit: status.limit,
        });
        throw new AIGatewayError(
          rateLimit.rateLimitMessage(status.used, status.limit),
          "RATE_LIMITED",
        );
      }

      let result: T;
      try {
        const traceId = tracing.startTrace(operation, userId);
        result = await tracing.runInTrace(traceId, operation, userId, executor);
      } catch (error) {
        logger.error("AI executor failed", {
          operation,
          error: errorMessage(error),
        });
        throw error;
      }

      if (schema) {
        const parsed = schema.safeParse(result);
        if (!parsed.success) {
          logger.error("AI output failed validation", {
            operation,
            issues: parsed.error.issues,
          });
          throw new AIGatewayError(
            "AI output failed validation",
            "UPSTREAM_ERROR",
          );
        }
        result = parsed.data;
      }

      await cache.setCached(operation, params, result);

      const activityAction = ACTIVITY_MAP[operation] ?? "ai." + operation;
      await activity
        .logActivity({
          userId,
          action: activityAction,
          entityType: operation,
          metadata: params,
        })
        .catch((error: unknown) => {
          logger.warn("Failed to log AI activity", {
            operation,
            error: errorMessage(error),
          });
        });

      return result;
    },
  };
}
