import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
import { prisma } from "@/lib/db";
import { repoGetChapterItems, repoCreateChapterItem } from "@/modules/course/course-repository";
import { lessonContentSchema, EMPTY_LESSON_CONTENT } from "@/modules/course/course-content-schemas";

const itemCreateSchema = z.object({
  title: z.string().min(1),
  type: z.enum(["LESSON", "ARTICLE", "DIALOGUE", "MEMORIZE", "EXERCISE"]).optional().default("LESSON"),
  content: lessonContentSchema.optional().default(EMPTY_LESSON_CONTENT),
  sortOrder: z.number().int().optional(),
});

async function checkChapterAccess(chapterId: number, userId: string) {
  const ch = await prisma.chapter.findUnique({
    where: { id: chapterId },
    include: { course: { select: { userId: true, visibility: true } } },
  });
  if (!ch) return { owner: false, public: false };
  return { owner: ch.course.userId === userId, public: ch.course.visibility === "PUBLIC" };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const chapterId = parseInt(id, 10);
  if (isNaN(chapterId)) return NextResponse.json({ error: "Invalid chapter ID" }, { status: 400 });

  const access = await checkChapterAccess(chapterId, userId);
  if (!access.owner && !access.public) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const items = await repoGetChapterItems({ chapterId });
  return NextResponse.json({ items });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const chapterId = parseInt(id, 10);
  if (isNaN(chapterId)) return NextResponse.json({ error: "Invalid chapter ID" }, { status: 400 });

  const access = await checkChapterAccess(chapterId, userId);
  if (!access.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = itemCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;

  const itemId = await repoCreateChapterItem({
    chapterId,
    type: data.type,
    title: data.title,
    sortOrder: data.sortOrder,
    content: data.content,
  });

  return NextResponse.json({ itemId }, { status: 201 });
}
