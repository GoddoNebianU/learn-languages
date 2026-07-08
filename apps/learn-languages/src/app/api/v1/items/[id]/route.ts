import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { requireAuth, parseIdParam, parseBody, forbidden, notFound } from "@/lib/api-route-helpers";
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
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const itemId = await parseIdParam(params, "item ID");
  if (itemId instanceof NextResponse) return itemId;

  const access = await checkItemAccess(itemId, userId);
  if (!access.owner && !access.public) return forbidden();

  const item = await repoGetChapterItemById(itemId);
  if (!item) return notFound("Item not found");

  return NextResponse.json({ item });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const itemId = await parseIdParam(params, "item ID");
  if (itemId instanceof NextResponse) return itemId;

  const access = await checkItemAccess(itemId, userId);
  if (!access.owner) return forbidden();

  const data = await parseBody(request, itemUpdateSchema);
  if (data instanceof NextResponse) return data;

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
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const itemId = await parseIdParam(params, "item ID");
  if (itemId instanceof NextResponse) return itemId;

  const access = await checkItemAccess(itemId, userId);
  if (!access.owner) return forbidden();

  await repoDeleteChapterItem({ id: itemId });
  return new NextResponse(null, { status: 204 });
}
