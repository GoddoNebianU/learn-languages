import {
  repoUpsertLessonProgress,
  repoFindLessonProgress,
  repoFindUserStreak,
  repoUpdateUserStreak,
} from "./course-progress-repository";

export async function serviceUpsertLessonProgress(
  userId: string,
  chapterItemId: string,
  status: "IN_PROGRESS" | "COMPLETED",
  lastViewedAt: Date,
  completedAt: Date | null,
): Promise<void> {
  await repoUpsertLessonProgress(
    userId,
    chapterItemId,
    status,
    lastViewedAt,
    completedAt,
  );
}

export async function serviceFindLessonProgress(
  userId: string,
  itemIds: string[],
) {
  return repoFindLessonProgress(userId, itemIds);
}

export async function serviceFindUserStreak(userId: string): Promise<{
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: Date | null;
} | null> {
  return repoFindUserStreak(userId);
}

export async function serviceUpdateUserStreak(
  userId: string,
  currentStreak: number,
  longestStreak: number,
  lastActiveDate: Date,
): Promise<void> {
  await repoUpdateUserStreak(
    userId,
    currentStreak,
    longestStreak,
    lastActiveDate,
  );
}
