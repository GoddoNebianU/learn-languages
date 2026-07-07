"use server";

import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { createLogger } from "@/lib/logger";

const log = createLogger("course-progress-action");

export async function actionMarkLessonViewed(itemId: number) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, message: "Unauthorized" };

  await prisma.lessonProgress.upsert({
    where: { userId_chapterItemId: { userId, chapterItemId: itemId } },
    create: { userId, chapterItemId: itemId, status: "in_progress", lastViewedAt: new Date() },
    update: { lastViewedAt: new Date(), status: "in_progress" },
  });

  await updateStreak(userId);
  return { success: true, message: "OK" };
}

export async function actionMarkLessonCompleted(itemId: number) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, message: "Unauthorized" };

  await prisma.lessonProgress.upsert({
    where: { userId_chapterItemId: { userId, chapterItemId: itemId } },
    create: { userId, chapterItemId: itemId, status: "completed", lastViewedAt: new Date(), completedAt: new Date() },
    update: { status: "completed", completedAt: new Date(), lastViewedAt: new Date() },
  });

  await updateStreak(userId);
  return { success: true, message: "OK" };
}

export async function actionGetCourseProgress(courseId: number) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, message: "Unauthorized" };

  const items = await prisma.chapterItem.findMany({
    where: { chapter: { courseId } },
    select: { id: true, sortOrder: true, chapter: { select: { sortOrder: true } } },
    orderBy: [{ chapter: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });

  const progress = await prisma.lessonProgress.findMany({
    where: { userId, chapterItem: { chapter: { courseId } } },
    select: { chapterItemId: true, status: true, completedAt: true, lastViewedAt: true },
  });

  const progressMap = new Map(progress.map((p) => [p.chapterItemId, p]));
  return {
    success: true,
    message: "OK",
    data: {
      items: items.map((item) => ({
        id: item.id,
        status: progressMap.get(item.id)?.status ?? "not_started",
        completedAt: progressMap.get(item.id)?.completedAt ?? null,
        lastViewedAt: progressMap.get(item.id)?.lastViewedAt ?? null,
      })),
      totalItems: items.length,
      completedItems: progress.filter((p) => p.status === "completed").length,
    },
  };
}

export async function actionGetStreak() {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, message: "Unauthorized" };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { currentStreak: true, longestStreak: true, lastActiveDate: true },
  });

  if (!user) return { success: false, message: "User not found" };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lastActive = user.lastActiveDate ? new Date(user.lastActiveDate) : null;
  if (lastActive) lastActive.setHours(0, 0, 0, 0);

  let displayStreak = user.currentStreak;
  if (lastActive) {
    const diffDays = Math.floor((today.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 1) displayStreak = 0;
  }

  return {
    success: true,
    message: "OK",
    data: { currentStreak: displayStreak, longestStreak: user.longestStreak },
  };
}

async function updateStreak(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { currentStreak: true, longestStreak: true, lastActiveDate: true },
  });
  if (!user) return;

  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const lastActive = user.lastActiveDate ? new Date(user.lastActiveDate) : null;
  if (lastActive) lastActive.setHours(0, 0, 0, 0);

  if (lastActive && lastActive.getTime() === today.getTime()) return;

  let newStreak = 1;
  if (lastActive) {
    const diffDays = Math.floor((today.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) newStreak = user.currentStreak + 1;
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      currentStreak: newStreak,
      longestStreak: Math.max(newStreak, user.longestStreak),
      lastActiveDate: now,
    },
  });
  log.info("Streak updated", { userId, streak: newStreak });
}
