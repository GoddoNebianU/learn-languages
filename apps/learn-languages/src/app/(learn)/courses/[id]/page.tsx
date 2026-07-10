import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { getCourse, getChapters, getChapterItems } from "@/modules/course/course-data";
import { CourseDetailClient } from "./CourseDetailClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const course = getCourse(id);
  return {
    title: course ? `${course.title} | Learn Languages` : "Course | Learn Languages",
    description: "View course chapters and lessons.",
  };
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const course = getCourse(id);
  if (!course) redirect("/courses");

  const userId = await getCurrentUserId();
  const chapters = getChapters(id);
  const chaptersWithItems = chapters.map((chapter) => ({
    ...chapter,
    items: getChapterItems(id, chapter.id).map((item) => ({
      ...item,
      content: null,
      deckId: null,
    })),
  }));

  return (
    <CourseDetailClient
      course={course}
      chapters={chaptersWithItems}
      currentUserId={userId}
    />
  );
}
