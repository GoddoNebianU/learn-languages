import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { getCourse, getChapterItem } from "@/modules/course/course-data";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { LessonViewClient } from "./LessonViewClient";
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; itemId: string }>;
}): Promise<Metadata> {
  const { id, itemId } = await params;
  const item = getChapterItem(id, itemId);
  return { title: item ? `${item.title} | Learn Languages` : "Lesson" };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string; itemId: string }>;
}) {
  const { id, itemId } = await params;

  const course = getCourse(id);
  if (!course) redirect("/courses");

  const item = getChapterItem(id, itemId);
  if (!item) redirect(`/courses/${id}`);

  const deck = await prisma.deck.findFirst({
    where: { sourceCourseId: id, sourceChapterItemId: itemId },
    select: { id: true },
  });

  const t = await getTranslations("courses");
  const userId = await getCurrentUserId();

  return (
    <>
      <div className="mb-4">
        <Link
          href={`/courses/${id}`}
          className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-primary-500"
        >
          <ChevronLeft size={16} />
          {t("backTo", { title: course.title })}
        </Link>
      </div>
      <LessonViewClient
        lesson={{
          ...item,
          content: item.content,
          deckId: deck?.id ?? null,
        }}
        courseTitle={course.title}
        courseId={id}
        courseLanguage={course.language}
        currentUserId={userId}
      />
    </>
  );
}
