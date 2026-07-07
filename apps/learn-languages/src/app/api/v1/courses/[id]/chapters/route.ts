import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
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
  const parsed = chapterCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;

  const chapterId = await repoCreateChapter({
    courseId,
    title: data.title,
    sortOrder: data.sortOrder,
  });

  return NextResponse.json({ chapterId }, { status: 201 });
}
