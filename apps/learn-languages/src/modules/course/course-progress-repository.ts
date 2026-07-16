import { prisma } from "@/lib/db";

export async function repoUpsertLessonProgress(
  userId: string,
  chapterItemId: string,
  status: "in_progress" | "completed",
  lastViewedAt: Date,
  completedAt: Date | null,
): Promise<void> {
  await prisma.lessonProgress.upsert({
    where: { userId_chapterItemId: { userId, chapterItemId } },
    create: { userId, chapterItemId, status, lastViewedAt, completedAt },
    update: { status, lastViewedAt, completedAt },
  });
}

export async function repoFindLessonProgress(userId: string, itemIds: string[]) {
  return prisma.lessonProgress.findMany({
    where: { userId, chapterItemId: { in: itemIds } },
    select: { chapterItemId: true, status: true, completedAt: true, lastViewedAt: true },
    take: 500,
  });
}

export async function repoFindUserStreak(userId: string): Promise<{
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: Date | null;
} | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { currentStreak: true, longestStreak: true, lastActiveDate: true },
  });
}

export async function repoUpdateUserStreak(
  userId: string,
  currentStreak: number,
  longestStreak: number,
  lastActiveDate: Date,
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { currentStreak, longestStreak, lastActiveDate },
  });
}
