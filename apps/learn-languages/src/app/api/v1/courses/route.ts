import { NextRequest, NextResponse } from "next/server";
import { getApiUserId } from "@/lib/api-auth";
import { repoGetCoursesByUserId, repoCreateCourse } from "@/modules/course/course-repository";

type Visibility = "PUBLIC" | "PRIVATE";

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
  if (!body?.title) return NextResponse.json({ error: "Missing required field: title" }, { status: 400 });

  const courseId = await repoCreateCourse({
    title: body.title,
    description: body.description ?? "",
    language: body.language ?? "",
    learnerLanguage: body.learnerLanguage ?? "",
    userId,
    visibility: (body.visibility as Visibility) ?? "PRIVATE",
  });

  return NextResponse.json({ courseId }, { status: 201 });
}
