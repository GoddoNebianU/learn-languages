import { prisma } from "@/lib/db";
import { Prisma } from "../../../generated/prisma/client";

export async function repoFindAiCache(
  cacheKey: string,
): Promise<{ output: unknown; updatedAt: Date } | null> {
  const entry = await prisma.aiCache.findUnique({
    where: { cacheKey },
    select: { output: true, updatedAt: true },
  });
  return entry ? { output: entry.output, updatedAt: entry.updatedAt } : null;
}

export async function repoUpsertAiCache(
  operation: string,
  cacheKey: string,
  params: Record<string, string>,
  output: unknown,
): Promise<void> {
  await prisma.aiCache.upsert({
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
}

export async function repoDeleteExpiredAiCache(
  expiredBefore: Date,
): Promise<number> {
  const result = await prisma.aiCache.deleteMany({
    where: { updatedAt: { lt: expiredBefore } },
  });
  return result.count;
}
