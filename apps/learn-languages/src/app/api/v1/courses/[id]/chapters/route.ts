import { NextRequest, NextResponse } from "next/server";
import { getApiUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/db";
import { repoGetChaptersByCourseId, repoCreateChapter } from "@/modules/course/course-repository";

async function checkCourseOwner(courseId: number, userId: string) {
  const c = await prisma.course.findUnique({ where: { id: courseId }, select: { userId: true, visibility: true } });
  if (!c) return { owner: false, public: false };
  return { owner: c.userId === userId, public: c.visibility === "PUBLIC" };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const courseId = parseInt(id, 10);
  if (isNaN(courseId)) return NextResponse.json({ error: "Invalid course ID" }, { status: 400 });

  const access = await checkCourseOwner(courseId, userId);
  if (!access.owner && !access.public) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const chapters = await repoGetChaptersByCourseId({ courseId });
  return NextResponse.json({ chapters });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const courseId = parseInt(id, 10);
  if (isNaN(courseId)) return NextResponse.json({ error: "Invalid course ID" }, { status: 400 });

  const isOwner = await checkCourseOwner(courseId, userId);
  if (!isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  if (!body?.title) return NextResponse.json({ error: "Missing required field: title" }, { status: 400 });

  const chapterId = await repoCreateChapter({
    courseId,
    title: body.title,
    sortOrder: body.sortOrder,
  });

  return NextResponse.json({ chapterId }, { status: 201 });
}
