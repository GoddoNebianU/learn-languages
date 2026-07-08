import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { requireAuth, parseIdParam, parseBody, forbidden, notFound } from "@/lib/api-route-helpers";
import { visibilitySchema } from "@/lib/validation";
import { prisma } from "@/lib/db";
import { repoGetCourseById, repoUpdateCourse, repoDeleteCourse } from "@/modules/course/course-repository";

const courseUpdateSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  language: z.string().optional(),
  learnerLanguage: z.string().optional(),
  visibility: visibilitySchema.optional(),
});

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const courseId = await parseIdParam(params, "course ID");
  if (courseId instanceof NextResponse) return courseId;

  const course = await repoGetCourseById({ id: courseId });
  if (!course) return notFound("Course not found");
  if (course.userId !== userId && course.visibility !== "PUBLIC")
    return forbidden();

  const chapters = await prisma.chapter.findMany({
    where: { courseId },
    orderBy: { sortOrder: "asc" },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });

  return NextResponse.json({ course, chapters });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const courseId = await parseIdParam(params, "course ID");
  if (courseId instanceof NextResponse) return courseId;

  const course = await repoGetCourseById({ id: courseId });
  if (!course) return notFound("Course not found");
  if (course.userId !== userId) return forbidden();

  const data = await parseBody(request, courseUpdateSchema);
  if (data instanceof NextResponse) return data;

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
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const courseId = await parseIdParam(params, "course ID");
  if (courseId instanceof NextResponse) return courseId;

  const course = await repoGetCourseById({ id: courseId });
  if (!course) return notFound("Course not found");
  if (course.userId !== userId) return forbidden();

  await repoDeleteCourse({ id: courseId });
  return new NextResponse(null, { status: 204 });
}
