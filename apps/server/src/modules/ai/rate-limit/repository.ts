import type { PrismaClient } from "@generated/client";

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
      return getPrisma().aiActivityLog.count({
        where: {
          userId,
          createdAt: { gte: since },
          action: { in: actions },
        },
      });
    },
  };
}
