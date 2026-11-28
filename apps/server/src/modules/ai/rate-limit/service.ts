import { AI_ACTIVITY_ACTIONS } from "@/lib/activity-actions";
import type { RateLimitRepository } from "./repository";

export const AI_ACTIONS = [
  AI_ACTIVITY_ACTIONS.TRANSLATE,
  AI_ACTIVITY_ACTIONS.DICTIONARY_LOOKUP,
  AI_ACTIVITY_ACTIONS.TTS_SYNTHESIZE,
  AI_ACTIVITY_ACTIONS.GEN_IPA,
  AI_ACTIVITY_ACTIONS.GEN_LANGUAGE,
  AI_ACTIVITY_ACTIONS.EXPLAIN_TEXT,
] as const;

export interface RateLimitStatus {
  allowed: boolean;
  used: number;
  limit: number;
}

export interface RateLimitService {
  checkRateLimit(userId: string): Promise<RateLimitStatus>;
  rateLimitMessage(used: number, limit: number): string;
}

export function createRateLimitService(options: {
  repository: RateLimitRepository;
  dailyLimit: number;
  now?: () => Date;
}): RateLimitService {
  const now = options.now ?? (() => new Date());

  return {
    async checkRateLimit(userId) {
      const startOfDay = new Date(now());
      startOfDay.setHours(0, 0, 0, 0);

      const used = await options.repository.countAiActionsSince(
        userId,
        startOfDay,
        [...AI_ACTIONS],
      );

      return {
        allowed: used < options.dailyLimit,
        used,
        limit: options.dailyLimit,
      };
    },

    rateLimitMessage(used, limit) {
      return `Daily AI limit reached (${used}/${limit}). Cached results still available. Resets at midnight.`;
    },
  };
}
