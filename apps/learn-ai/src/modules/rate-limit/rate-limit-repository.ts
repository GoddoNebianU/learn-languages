import { prisma } from "@/lib/db";

export async function repoCountAiActionsSince(
  userId: string,
  since: Date,
  actions: string[],
): Promise<number> {
  return prisma.activityLog.count({
    where: {
      userId,
      createdAt: { gte: since },
      action: { in: actions },
    },
  });
}
