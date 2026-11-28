import type { RateLimitRepository } from "./repository";

export const AI_ACTIONS = [
  "translator.translate",
  "dictionary.lookup",
  "tts.synthesize",
  "translator.gen_ipa",
  "translator.gen_language",
  "explain.text",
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
