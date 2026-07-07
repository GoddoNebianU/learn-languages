import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
import { repoGetCoursesByUserId, repoCreateCourse } from "@/modules/course/course-repository";

const courseCreateSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(""),
  language: z.string().optional().default(""),
  learnerLanguage: z.string().optional().default(""),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
});

export async function GET(request: NextRequest) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const courses = await repoGetCoursesByUserId({ userId });
  return NextResponse.json({ courses });
}

export async function POST(request: NextRequest) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = courseCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;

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
