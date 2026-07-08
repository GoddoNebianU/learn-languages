import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { requireAuth, parseBody } from "@/lib/api-route-helpers";
import { visibilitySchema } from "@/lib/validation";
import { repoGetCoursesByUserId, repoCreateCourse } from "@/modules/course/course-repository";

const courseCreateSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(""),
  language: z.string().optional().default(""),
  learnerLanguage: z.string().optional().default(""),
  visibility: visibilitySchema.optional(),
});

export async function GET(request: NextRequest) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const courses = await repoGetCoursesByUserId({ userId });
  return NextResponse.json({ courses });
}

export async function POST(request: NextRequest) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const data = await parseBody(request, courseCreateSchema);
  if (data instanceof NextResponse) return data;

  const courseId = await repoCreateCourse({
    title: data.title,
    description: data.description,
    language: data.language,
    learnerLanguage: data.learnerLanguage,
    userId,
    visibility: data.visibility ?? "PRIVATE",
  });

  return NextResponse.json({ courseId }, { status: 201 });
}
