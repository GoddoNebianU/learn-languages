import { NextRequest, NextResponse } from "next/server";
import { getApiUserId } from "@/lib/api-auth";
import { prisma } from "@/lib/db";
import { repoGetChapterItemById, repoUpdateChapterItem, repoDeleteChapterItem } from "@/modules/course/course-repository";

async function checkItemOwner(itemId: number, userId: string) {
  const item = await prisma.chapterItem.findUnique({
    where: { id: itemId },
    include: { chapter: { include: { course: { select: { userId: true } } } } },
  });
  return item?.chapter.course.userId === userId;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const itemId = parseInt(id, 10);
  if (isNaN(itemId)) return NextResponse.json({ error: "Invalid item ID" }, { status: 400 });

  const item = await repoGetChapterItemById(itemId);
  if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

  return NextResponse.json({ item });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const itemId = parseInt(id, 10);
  if (isNaN(itemId)) return NextResponse.json({ error: "Invalid item ID" }, { status: 400 });

  const isOwner = await checkItemOwner(itemId, userId);
  if (!isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });

  await repoUpdateChapterItem({
    id: itemId,
    title: body.title,
    sortOrder: body.sortOrder,
    content: body.content,
    deckId: body.deckId,
  });

  const updated = await repoGetChapterItemById(itemId);
  return NextResponse.json({ item: updated });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const itemId = parseInt(id, 10);
  if (isNaN(itemId)) return NextResponse.json({ error: "Invalid item ID" }, { status: 400 });

  const isOwner = await checkItemOwner(itemId, userId);
  if (!isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await repoDeleteChapterItem({ id: itemId });
  return new NextResponse(null, { status: 204 });
}
