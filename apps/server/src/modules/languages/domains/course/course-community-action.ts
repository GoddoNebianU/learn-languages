import { getCurrentUserId } from "@/modules/languages/context";
import {
  UNAUTHORIZED_RESULT,
  forbiddenResult,
  withActionErrorHandling,
} from "@/modules/languages/action-result";
import {
  validateActionInputAddComment,
  validateActionInputSubmitRating,
} from "./course-action-dto";
import {
  serviceGetCourseComments,
  serviceCreateComment,
  serviceFindCommentOwner,
  serviceDeleteComment,
  serviceGetCourseRatings,
  serviceUpsertRating,
} from "./course-community-service";

// @public
export async function actionGetCourseComments(
  courseId: string,
  chapterItemId?: string,
) {
  const comments = await serviceGetCourseComments(
    courseId,
    chapterItemId ?? null,
  );
  return { success: true, message: "OK", data: comments };
}

export async function actionAddComment(input: {
  courseId: string;
  content: string;
  chapterItemId?: string;
}) {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;

  return withActionErrorHandling(
    async () => {
      const validatedInput = validateActionInputAddComment(input);
      const comment = await serviceCreateComment(
        userId,
        validatedInput.courseId,
        validatedInput.chapterItemId ?? null,
        validatedInput.content.trim(),
      );
      return { success: true, message: "OK", data: comment };
    },
    "Failed to add comment",
    "Failed to add comment",
  );
}

export async function actionDeleteComment(commentId: string) {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;

  const comment = await serviceFindCommentOwner(commentId);
  if (!comment || comment.userId !== userId) {
    return forbiddenResult("delete this comment");
  }

  await serviceDeleteComment(commentId);
  return { success: true, message: "OK" };
}

// @public
export async function actionGetCourseRating(courseId: string) {
  const ratings = await serviceGetCourseRatings(courseId);

  const avg =
    ratings.length > 0
      ? ratings.reduce((acc, r) => acc + r.rating, 0) / ratings.length
      : 0;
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

export async function actionSubmitRating(input: {
  courseId: string;
  rating: number;
  review?: string;
}) {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;

  return withActionErrorHandling(
    async () => {
      const validatedInput = validateActionInputSubmitRating(input);
      await serviceUpsertRating(
        userId,
        validatedInput.courseId,
        validatedInput.rating,
        validatedInput.review?.trim() || null,
      );
      return { success: true, message: "OK" };
    },
    "Failed to submit rating",
    "Failed to submit rating",
  );
}
