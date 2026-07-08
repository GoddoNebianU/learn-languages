import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { requireAuth, parseIdParam, parseBody, forbidden } from "@/lib/api-route-helpers";
import { prisma } from "@/lib/db";
import { repoUpdateChapter, repoDeleteChapter } from "@/modules/course/course-repository";

const chapterUpdateSchema = z.object({
  title: z.string().min(1).optional(),
  sortOrder: z.number().int().optional(),
});

async function checkChapterOwner(chapterId: number, userId: string) {
  const ch = await prisma.chapter.findUnique({
    where: { id: chapterId },
    include: { course: { select: { userId: true } } },
  });
  return ch?.course.userId === userId;
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const chapterId = await parseIdParam(params, "chapter ID");
  if (chapterId instanceof NextResponse) return chapterId;

  const isOwner = await checkChapterOwner(chapterId, userId);
  if (!isOwner) return forbidden();

  const data = await parseBody(request, chapterUpdateSchema);
  if (data instanceof NextResponse) return data;

  await repoUpdateChapter({ id: chapterId, title: data.title, sortOrder: data.sortOrder });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const chapterId = await parseIdParam(params, "chapter ID");
  if (chapterId instanceof NextResponse) return chapterId;

  const isOwner = await checkChapterOwner(chapterId, userId);
  if (!isOwner) return forbidden();

  await repoDeleteChapter({ id: chapterId });
  return new NextResponse(null, { status: 204 });
}
