import {
  repoGetCourseComments,
  repoCreateComment,
  repoFindCommentOwner,
  repoDeleteComment,
  repoGetCourseRatings,
  repoUpsertRating,
} from "./course-community-repository";

export async function serviceGetCourseComments(
  courseId: string,
  chapterItemId: string | null,
) {
  return repoGetCourseComments(courseId, chapterItemId);
}

export async function serviceCreateComment(
  userId: string,
  courseId: string,
  chapterItemId: string | null,
  content: string,
) {
  return repoCreateComment(userId, courseId, chapterItemId, content);
}

export async function serviceFindCommentOwner(
  commentId: string,
): Promise<{ userId: string } | null> {
  return repoFindCommentOwner(commentId);
}

export async function serviceDeleteComment(commentId: string): Promise<void> {
  await repoDeleteComment(commentId);
}

export async function serviceGetCourseRatings(courseId: string) {
  return repoGetCourseRatings(courseId);
}

export async function serviceUpsertRating(
  userId: string,
  courseId: string,
  rating: number,
  review: string | null,
): Promise<void> {
  await repoUpsertRating(userId, courseId, rating, review);
}
