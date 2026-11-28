import type { PrismaClient } from "@generated/ai/client";
import { Prisma } from "@generated/ai/client";

export interface AiCacheRepository {
  find(cacheKey: string): Promise<{ output: unknown; updatedAt: Date } | null>;
  upsert(
    operation: string,
    cacheKey: string,
    params: Record<string, string>,
    output: unknown,
  ): Promise<void>;
  deleteExpired(expiredBefore: Date): Promise<number>;
}

export function createAiCacheRepository(
  getPrisma: () => PrismaClient,
): AiCacheRepository {
  return {
    async find(cacheKey) {
      const entry = await getPrisma().aiCache.findUnique({
        where: { cacheKey },
        select: { output: true, updatedAt: true },
      });
      return entry
        ? { output: entry.output, updatedAt: entry.updatedAt }
        : null;
    },

    async upsert(operation, cacheKey, params, output) {
      await getPrisma().aiCache.upsert({
        where: { cacheKey },
        create: {
          operation,
          cacheKey,
          input: params as Prisma.InputJsonValue,
          output: output as Prisma.InputJsonValue,
        },
        update: {
          output: output as Prisma.InputJsonValue,
        },
      });
    },

    async deleteExpired(expiredBefore) {
      const result = await getPrisma().aiCache.deleteMany({
        where: { updatedAt: { lt: expiredBefore } },
      });
      return result.count;
    },
  };
}
