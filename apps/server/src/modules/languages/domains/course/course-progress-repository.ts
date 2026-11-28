import { prisma } from "@/modules/languages/db";

export async function repoUpsertLessonProgress(
  userId: string,
  chapterItemId: string,
  status: "IN_PROGRESS" | "COMPLETED",
  lastViewedAt: Date,
  completedAt: Date | null,
): Promise<void> {
  await prisma.lessonProgress.upsert({
    where: { userId_chapterItemId: { userId, chapterItemId } },
    create: { userId, chapterItemId, status, lastViewedAt, completedAt },
    update: { status, lastViewedAt, completedAt },
  });
}

export async function repoFindLessonProgress(
  userId: string,
  itemIds: string[],
) {
  return prisma.lessonProgress.findMany({
    where: { userId, chapterItemId: { in: itemIds } },
    select: {
      chapterItemId: true,
      status: true,
      completedAt: true,
      lastViewedAt: true,
    },
    take: 500,
  });
}

export async function repoFindUserStreak(userId: string): Promise<{
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: Date | null;
} | null> {
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { currentStreak: true, longestStreak: true, lastActiveDate: true },
  });
  // 尚无 profile 行 → 视为零 streak（与 UserProfile @default(0) 一致）。
  return (
    profile ?? { currentStreak: 0, longestStreak: 0, lastActiveDate: null }
  );
}

export async function repoUpdateUserStreak(
  userId: string,
  currentStreak: number,
  longestStreak: number,
  lastActiveDate: Date,
): Promise<void> {
  await prisma.userProfile.upsert({
    where: { userId },
    create: { userId, currentStreak, longestStreak, lastActiveDate },
    update: { currentStreak, longestStreak, lastActiveDate },
  });
}
