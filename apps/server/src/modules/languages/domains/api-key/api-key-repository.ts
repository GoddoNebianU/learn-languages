import { prisma } from "@/modules/languages/db";
import type {
  RepoInputCreateApiKey,
  RepoOutputApiKey,
} from "./api-key-repository-dto";

export async function repoCreateApiKey(
  input: RepoInputCreateApiKey,
): Promise<RepoOutputApiKey> {
  return prisma.apiKey.create({
    data: {
      name: input.name,
      keyHash: input.keyHash,
      keyPrefix: input.keyPrefix,
      userId: input.userId,
    },
  });
}

export async function repoListApiKeysByUserId(
  userId: string,
): Promise<RepoOutputApiKey[]> {
  return prisma.apiKey.findMany({
    where: { userId, revokedAt: null },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function repoRevokeApiKey(
  id: string,
  userId: string,
): Promise<void> {
  await prisma.apiKey.updateMany({
    where: { id, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
