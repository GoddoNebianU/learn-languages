import type { PrismaClient } from "@generated/ai/client";

export interface RateLimitRepository {
  countAiActionsSince(
    userId: string,
    since: Date,
    actions: string[],
  ): Promise<number>;
}

export function createRateLimitRepository(
  getPrisma: () => PrismaClient,
): RateLimitRepository {
  return {
    countAiActionsSince(userId, since, actions) {
      return getPrisma().activityLog.count({
        where: {
          userId,
          createdAt: { gte: since },
          action: { in: actions },
        },
      });
    },
  };
}
