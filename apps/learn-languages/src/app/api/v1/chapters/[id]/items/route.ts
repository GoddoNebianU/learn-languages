import { NextRequest, NextResponse } from "next/server";
import { getApiUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/db";
import { repoGetChapterItems, repoCreateChapterItem } from "@/modules/course/course-repository";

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
  if (!body?.title) return NextResponse.json({ error: "Missing required field: title" }, { status: 400 });

  const itemId = await repoCreateChapterItem({
    chapterId,
    type: body.type ?? "LESSON",
    title: body.title,
    sortOrder: body.sortOrder,
    content: body.content ?? {},
  });

  return NextResponse.json({ itemId }, { status: 201 });
}
