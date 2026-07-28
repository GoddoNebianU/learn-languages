"use server";

import { getCurrentUserId } from "@/modules/shared/action-utils";
import { createLogger } from "@/lib/logger";
import { UNAUTHORIZED_RESULT } from "@/lib/action-result";
import { getChapters, getChapterItems } from "./course-data";
import {
  repoUpsertLessonProgress,
  repoFindLessonProgress,
  repoFindUserStreak,
  repoUpdateUserStreak,
} from "./course-progress-repository";

const log = createLogger("course-progress-action");

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Diff in whole days between two dates, both floored to local midnight.
// Returns null when `lastActive` is null (no prior activity).
function daysSinceLastActive(today: Date, lastActive: Date | null): number | null {
  if (!lastActive) return null;
  const t = new Date(today);
  t.setHours(0, 0, 0, 0);
  const l = new Date(lastActive);
  l.setHours(0, 0, 0, 0);
  return Math.floor((t.getTime() - l.getTime()) / MS_PER_DAY);
}

export async function actionMarkLessonViewed(itemId: string) {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;

  await repoUpsertLessonProgress(userId, itemId, "in_progress", new Date(), null);

  await updateStreak(userId);
  return { success: true, message: "OK" };
}

export async function actionMarkLessonCompleted(itemId: string) {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;

  await repoUpsertLessonProgress(userId, itemId, "completed", new Date(), new Date());

  await updateStreak(userId);
  return { success: true, message: "OK" };
}

export async function actionGetCourseProgress(courseId: string) {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;

  const chapters = getChapters(courseId);
  const allItems = chapters.flatMap((ch) => getChapterItems(courseId, ch.id));

  const progress = await repoFindLessonProgress(
    userId,
    allItems.map((i) => i.id)
  );

  const progressMap = new Map(progress.map((p) => [p.chapterItemId, p]));
  return {
    success: true,
    message: "OK",
    data: {
      items: allItems.map((item) => ({
        id: item.id,
        status: progressMap.get(item.id)?.status ?? "not_started",
        completedAt: progressMap.get(item.id)?.completedAt ?? null,
        lastViewedAt: progressMap.get(item.id)?.lastViewedAt ?? null,
      })),
      totalItems: allItems.length,
      completedItems: progress.filter((p) => p.status === "completed").length,
    },
  };
}

export async function actionGetStreak() {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;

  const user = await repoFindUserStreak(userId);

  if (!user) return { success: false, message: "User not found" };

  const today = new Date();
  const lastActive = user.lastActiveDate ? new Date(user.lastActiveDate) : null;

  let displayStreak = user.currentStreak;
  const diffDays = daysSinceLastActive(today, lastActive);
  if (diffDays !== null && diffDays > 1) displayStreak = 0;

  return {
    success: true,
    message: "OK",
    data: { currentStreak: displayStreak, longestStreak: user.longestStreak },
  };
}

async function updateStreak(userId: string) {
  const user = await repoFindUserStreak(userId);
  if (!user) return;

  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const lastActive = user.lastActiveDate ? new Date(user.lastActiveDate) : null;
  const diffDays = daysSinceLastActive(today, lastActive);
  if (diffDays === 0) return;

  let newStreak = 1;
  if (diffDays === 1) newStreak = user.currentStreak + 1;

  await repoUpdateUserStreak(userId, newStreak, Math.max(newStreak, user.longestStreak), now);
  log.info("Streak updated", { userId, streak: newStreak });
}
