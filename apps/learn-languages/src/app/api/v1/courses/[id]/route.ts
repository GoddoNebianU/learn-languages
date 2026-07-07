import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
import { prisma } from "@/lib/db";
import { repoGetCourseById, repoUpdateCourse, repoDeleteCourse } from "@/modules/course/course-repository";

const courseUpdateSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  language: z.string().optional(),
  learnerLanguage: z.string().optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
});

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const courseId = parseInt(id, 10);
  if (isNaN(courseId)) return NextResponse.json({ error: "Invalid course ID" }, { status: 400 });

  const course = await repoGetCourseById({ id: courseId });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });
  if (course.userId !== userId && course.visibility !== "PUBLIC")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const chapters = await prisma.chapter.findMany({
    where: { courseId },
    orderBy: { sortOrder: "asc" },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });

  return NextResponse.json({ course, chapters });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const courseId = parseInt(id, 10);
  if (isNaN(courseId)) return NextResponse.json({ error: "Invalid course ID" }, { status: 400 });

  const course = await repoGetCourseById({ id: courseId });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });
  if (course.userId !== userId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = courseUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;

  await repoUpdateCourse({
    id: courseId,
    title: data.title,
    description: data.description,
    language: data.language,
    learnerLanguage: data.learnerLanguage,
    visibility: data.visibility,
  });

  const updated = await repoGetCourseById({ id: courseId });
  return NextResponse.json({ course: updated });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const courseId = parseInt(id, 10);
  if (isNaN(courseId)) return NextResponse.json({ error: "Invalid course ID" }, { status: 400 });

  const course = await repoGetCourseById({ id: courseId });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });
  if (course.userId !== userId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await repoDeleteCourse({ id: courseId });
  return new NextResponse(null, { status: 204 });
}
