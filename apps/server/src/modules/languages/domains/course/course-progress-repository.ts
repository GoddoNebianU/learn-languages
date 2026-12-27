import { getDb } from "@/db";

export async function repoUpsertLessonProgress(
  userId: string,
  chapterItemId: string,
  status: "IN_PROGRESS" | "COMPLETED",
  lastViewedAt: Date,
  completedAt: Date | null,
): Promise<void> {
  await getDb().lessonProgress.upsert({
    where: { userId_chapterItemId: { userId, chapterItemId } },
    create: { userId, chapterItemId, status, lastViewedAt, completedAt },
    update:
      status === "COMPLETED"
        ? { status, lastViewedAt, completedAt }
        : { lastViewedAt },
  });
}

export async function repoFindLessonProgress(
  userId: string,
  itemIds: string[],
) {
  return getDb().lessonProgress.findMany({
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
  const profile = await getDb().userProfile.findUnique({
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
  await getDb().userProfile.upsert({
    where: { userId },
    create: { userId, currentStreak, longestStreak, lastActiveDate },
    update: { currentStreak, longestStreak, lastActiveDate },
  });
}
