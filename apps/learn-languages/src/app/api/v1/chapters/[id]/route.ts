import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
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
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const chapterId = parseInt(id, 10);
  if (isNaN(chapterId)) return NextResponse.json({ error: "Invalid chapter ID" }, { status: 400 });

  const isOwner = await checkChapterOwner(chapterId, userId);
  if (!isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = chapterUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;

  await repoUpdateChapter({ id: chapterId, title: data.title, sortOrder: data.sortOrder });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const chapterId = parseInt(id, 10);
  if (isNaN(chapterId)) return NextResponse.json({ error: "Invalid chapter ID" }, { status: 400 });

  const isOwner = await checkChapterOwner(chapterId, userId);
  if (!isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await repoDeleteChapter({ id: chapterId });
  return new NextResponse(null, { status: 204 });
}
