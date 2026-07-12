import { prisma } from "@/lib/db";
import { Prisma } from "../../../generated/prisma/client";

export async function repoFindAiCache(cacheKey: string): Promise<unknown | null> {
  const entry = await prisma.aiCache.findUnique({
    where: { cacheKey },
    select: { output: true },
  });
  return entry?.output ?? null;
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
      input: structuredClone(params) as Prisma.InputJsonValue,
      output: structuredClone(output) as Prisma.InputJsonValue,
    },
    update: {
      output: structuredClone(output) as Prisma.InputJsonValue,
    },
  });
}
