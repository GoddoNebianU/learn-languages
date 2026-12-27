import type { ZodType } from "zod";
import type { Logger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import type { AiOperation } from "./contracts";
import { AIGatewayError } from "./contracts";
import type { AiCache } from "./cache/service";
import type { RateLimitService } from "./rate-limit/service";
import type { ActivityLogger } from "./activity/service";
import { AI_ACTIVITY_ACTIONS } from "@/lib/activity-actions";

const ACTIVITY_MAP: Record<AiOperation, string> = {
  translate: AI_ACTIVITY_ACTIONS.TRANSLATE,
  dictionary: AI_ACTIVITY_ACTIONS.DICTIONARY_LOOKUP,
  tts: AI_ACTIVITY_ACTIONS.TTS_SYNTHESIZE,
  ipa: AI_ACTIVITY_ACTIONS.GEN_IPA,
  language: AI_ACTIVITY_ACTIONS.GEN_LANGUAGE,
  explain: AI_ACTIVITY_ACTIONS.EXPLAIN_TEXT,
};

export interface AiGateway {
  runAiOperation<T>(
    operation: AiOperation,
    params: Record<string, string>,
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
  logger: Logger;
}

export function createAiGateway(options: AiGatewayOptions): AiGateway {
  const { cache, rateLimit, activity, logger } = options;

  return {
    async runAiOperation<T>(
      operation: AiOperation,
      params: Record<string, string>,
      forceRefresh: boolean,
      userId: string,
      executor: () => Promise<T>,
      schema?: ZodType<T>,
    ): Promise<T> {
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
        result = await executor();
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

      await activity.logActivity({
        userId,
        action: ACTIVITY_MAP[operation],
        entityType: operation,
      });
      return result;
    },
  };
}
