import { prisma } from "@/modules/languages/db";

export async function repoGetCourseComments(
  courseId: string,
  chapterItemId: string | null,
) {
  return prisma.courseComment.findMany({
    where: { courseId, chapterItemId },
    include: {
      user: { select: { username: true, displayUsername: true, image: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function repoCreateComment(
  userId: string,
  courseId: string,
  chapterItemId: string | null,
  content: string,
) {
  return prisma.courseComment.create({
    data: { userId, courseId, chapterItemId, content },
  });
}

export async function repoFindCommentOwner(
  commentId: string,
): Promise<{ userId: string } | null> {
  const comment = await prisma.courseComment.findUnique({
    where: { id: commentId },
    select: { userId: true },
  });
  return comment;
}

export async function repoDeleteComment(commentId: string): Promise<void> {
  await prisma.courseComment.delete({ where: { id: commentId } });
}

export async function repoGetCourseRatings(courseId: string) {
  return prisma.courseRating.findMany({
    where: { courseId },
    include: {
      user: { select: { username: true, displayUsername: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function repoUpsertRating(
  userId: string,
  courseId: string,
  rating: number,
  review: string | null,
): Promise<void> {
  await prisma.courseRating.upsert({
    where: { userId_courseId: { userId, courseId } },
    create: { userId, courseId, rating, review },
    update: { rating, review },
  });
}
