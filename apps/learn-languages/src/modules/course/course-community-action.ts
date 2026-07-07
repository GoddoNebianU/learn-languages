"use server";

import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { createLogger } from "@/lib/logger";
import { ValidateError } from "@/lib/errors";
import { validateActionInputAddComment, validateActionInputSubmitRating } from "./course-action-dto";

const log = createLogger("course-community-action");

// @public
export async function actionGetCourseComments(courseId: number, chapterItemId?: number) {
  const comments = await prisma.courseComment.findMany({
    where: { courseId, chapterItemId: chapterItemId ?? null },
    include: {
      user: { select: { username: true, displayUsername: true, image: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return { success: true, message: "OK", data: comments };
}

export async function actionAddComment(input: { courseId: number; content: string; chapterItemId?: number }) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, message: "Unauthorized" };

  try {
    const validatedInput = validateActionInputAddComment(input);
    const comment = await prisma.courseComment.create({
      data: {
        userId,
        courseId: validatedInput.courseId,
        chapterItemId: validatedInput.chapterItemId ?? null,
        content: validatedInput.content.trim(),
      },
    });
    return { success: true, message: "OK", data: comment };
  } catch (e) {
    if (e instanceof ValidateError) {
      return { success: false, message: e.message };
    }
    log.error("Failed to add comment", { error: e });
    return { success: false, message: "Failed to add comment" };
  }
}

export async function actionDeleteComment(commentId: string) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, message: "Unauthorized" };

  const comment = await prisma.courseComment.findUnique({ where: { id: commentId }, select: { userId: true } });
  if (!comment || comment.userId !== userId) {
    return { success: false, message: "Forbidden" };
  }

  await prisma.courseComment.delete({ where: { id: commentId } });
  return { success: true, message: "OK" };
}

// @public
export async function actionGetCourseRating(courseId: number) {
  const ratings = await prisma.courseRating.findMany({
    where: { courseId },
    include: {
      user: { select: { username: true, displayUsername: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const avg = ratings.length > 0 ? ratings.reduce((acc, r) => acc + r.rating, 0) / ratings.length : 0;
  return {
    success: true,
    message: "OK",
    data: {
      average: Math.round(avg * 10) / 10,
      count: ratings.length,
      ratings,
    },
  };
}

export async function actionSubmitRating(input: { courseId: number; rating: number; review?: string }) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, message: "Unauthorized" };

  try {
    const validatedInput = validateActionInputSubmitRating(input);
    await prisma.courseRating.upsert({
      where: { userId_courseId: { userId, courseId: validatedInput.courseId } },
      create: { userId, courseId: validatedInput.courseId, rating: validatedInput.rating, review: validatedInput.review?.trim() || null },
      update: { rating: validatedInput.rating, review: validatedInput.review?.trim() || null },
    });
    return { success: true, message: "OK" };
  } catch (e) {
    if (e instanceof ValidateError) {
      return { success: false, message: e.message };
    }
    log.error("Failed to submit rating", { error: e });
    return { success: false, message: "Failed to submit rating" };
  }
}
