import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
import { prisma } from "@/lib/db";
import { repoGetChapterItemById, repoUpdateChapterItem, repoDeleteChapterItem } from "@/modules/course/course-repository";
import { lessonContentSchema } from "@/modules/course/course-content-schemas";

const itemUpdateSchema = z.object({
  title: z.string().min(1).optional(),
  content: lessonContentSchema.optional(),
  sortOrder: z.number().int().optional(),
  deckId: z.number().int().nullable().optional(),
});

async function checkItemAccess(itemId: number, userId: string) {
  const item = await prisma.chapterItem.findUnique({
    where: { id: itemId },
    include: { chapter: { include: { course: { select: { userId: true, visibility: true } } } } },
  });
  if (!item) return { owner: false, public: false };
  return { owner: item.chapter.course.userId === userId, public: item.chapter.course.visibility === "PUBLIC" };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const itemId = parseInt(id, 10);
  if (isNaN(itemId)) return NextResponse.json({ error: "Invalid item ID" }, { status: 400 });

  const access = await checkItemAccess(itemId, userId);
  if (!access.owner && !access.public) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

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

  const access = await checkItemAccess(itemId, userId);
  if (!access.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = itemUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;

  await repoUpdateChapterItem({
    id: itemId,
    title: data.title,
    sortOrder: data.sortOrder,
    content: data.content,
    deckId: data.deckId,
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

  const access = await checkItemAccess(itemId, userId);
  if (!access.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await repoDeleteChapterItem({ id: itemId });
  return new NextResponse(null, { status: 204 });
}
