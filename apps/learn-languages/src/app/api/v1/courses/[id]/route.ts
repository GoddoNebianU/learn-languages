import { NextRequest, NextResponse } from "next/server";
import { getApiUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/db";
import { repoGetCourseById, repoUpdateCourse, repoDeleteCourse } from "@/modules/course/course-repository";

type Visibility = "PUBLIC" | "PRIVATE";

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
  if (!body) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });

  await repoUpdateCourse({
    id: courseId,
    title: body.title,
    description: body.description,
    language: body.language,
    learnerLanguage: body.learnerLanguage,
    visibility: body.visibility as Visibility | undefined,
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
