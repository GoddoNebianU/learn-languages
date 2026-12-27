import {
  forbiddenResult,
  requireActionUser,
} from "@/modules/languages/action-result";
import { z } from "zod";
import { validate } from "../../validate";
import {
  repoGetCourseComments,
  repoCreateComment,
  repoFindCommentOwner,
  repoDeleteComment,
  repoGetCourseRatings,
  repoUpsertRating,
} from "./course-community-repository";

const id = z.string().min(1).max(100);
const commentSchema = z.object({
  courseId: id,
  content: z.string().trim().min(1).max(2000),
  chapterItemId: id.optional(),
});
const ratingSchema = z.object({
  courseId: id,
  rating: z.number().int().min(1).max(5),
  review: z.string().max(1000).optional(),
});
export async function actionGetCourseComments(
  courseId: string,
  chapterItemId?: string,
) {
  const comments = await repoGetCourseComments(courseId, chapterItemId ?? null);
  return { success: true, message: "OK", data: comments };
}

export async function actionAddComment(input: unknown) {
  const userId = requireActionUser();

  const validatedInput = validate(input, commentSchema);
  const comment = await repoCreateComment(
    userId,
    validatedInput.courseId,
    validatedInput.chapterItemId ?? null,
    validatedInput.content,
  );
  return { success: true, message: "OK", data: comment };
}

export async function actionDeleteComment(commentId: string) {
  const userId = requireActionUser();

  const comment = await repoFindCommentOwner(commentId);
  if (!comment || comment.userId !== userId) {
    return forbiddenResult("delete this comment");
  }

  await repoDeleteComment(commentId);
  return { success: true, message: "OK" };
}

export async function actionGetCourseRating(courseId: string) {
  const ratings = await repoGetCourseRatings(courseId);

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

export async function actionSubmitRating(input: unknown) {
  const userId = requireActionUser();

  const validatedInput = validate(input, ratingSchema);
  await repoUpsertRating(
    userId,
    validatedInput.courseId,
    validatedInput.rating,
    validatedInput.review?.trim() || null,
  );
  return { success: true, message: "OK" };
}
