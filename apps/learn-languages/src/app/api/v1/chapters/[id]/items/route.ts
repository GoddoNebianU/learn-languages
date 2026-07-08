import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { requireAuth, parseIdParam, parseBody, forbidden } from "@/lib/api-route-helpers";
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
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const chapterId = await parseIdParam(params, "chapter ID");
  if (chapterId instanceof NextResponse) return chapterId;

  const access = await checkChapterAccess(chapterId, userId);
  if (!access.owner && !access.public) return forbidden();

  const items = await repoGetChapterItems({ chapterId });
  return NextResponse.json({ items });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const chapterId = await parseIdParam(params, "chapter ID");
  if (chapterId instanceof NextResponse) return chapterId;

  const access = await checkChapterAccess(chapterId, userId);
  if (!access.owner) return forbidden();

  const data = await parseBody(request, itemCreateSchema);
  if (data instanceof NextResponse) return data;

  const itemId = await repoCreateChapterItem({
    chapterId,
    type: data.type,
    title: data.title,
    sortOrder: data.sortOrder,
    content: data.content,
  });

  return NextResponse.json({ itemId }, { status: 201 });
}
