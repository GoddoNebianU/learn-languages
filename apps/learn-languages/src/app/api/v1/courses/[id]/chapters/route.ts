import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { requireAuth, parseIdParam, parseBody, forbidden } from "@/lib/api-route-helpers";
import { prisma } from "@/lib/db";
import { repoGetChaptersByCourseId, repoCreateChapter } from "@/modules/course/course-repository";

const chapterCreateSchema = z.object({
  title: z.string().min(1),
  sortOrder: z.number().int().optional(),
});

async function checkCourseOwner(courseId: number, userId: string) {
  const c = await prisma.course.findUnique({ where: { id: courseId }, select: { userId: true, visibility: true } });
  if (!c) return { owner: false, public: false };
  return { owner: c.userId === userId, public: c.visibility === "PUBLIC" };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const courseId = await parseIdParam(params, "course ID");
  if (courseId instanceof NextResponse) return courseId;

  const access = await checkCourseOwner(courseId, userId);
  if (!access.owner && !access.public) return forbidden();

  const chapters = await repoGetChaptersByCourseId({ courseId });
  return NextResponse.json({ chapters });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const courseId = await parseIdParam(params, "course ID");
  if (courseId instanceof NextResponse) return courseId;

  const isOwner = await checkCourseOwner(courseId, userId);
  if (!isOwner) return forbidden();

  const data = await parseBody(request, chapterCreateSchema);
  if (data instanceof NextResponse) return data;

  const chapterId = await repoCreateChapter({
    courseId,
    title: data.title,
    sortOrder: data.sortOrder,
  });

  return NextResponse.json({ chapterId }, { status: 201 });
}
