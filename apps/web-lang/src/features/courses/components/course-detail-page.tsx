import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Spinner } from "@goddonebianu/design-system/spinner";

import { fetchChapterItems, fetchChapters, fetchCourse } from "@/lib/api";
import { useSession } from "@/lib/queries";
import {
  chapterItemsResponseSchema,
  chaptersResponseSchema,
  courseResponseSchema,
  type ChapterWithItems,
  type PublicCourse,
} from "@/features/courses/types";
import { CourseDetailClient } from "@/features/courses/components/course-detail-client";

interface CourseDetailPageProps {
  courseId: string;
}

export function CourseDetailPage({ courseId }: CourseDetailPageProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const session = useSession();
  const [course, setCourse] = useState<PublicCourse | null>(null);
  const [chapters, setChapters] = useState<ChapterWithItems[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const coursePayload = courseResponseSchema.parse(await fetchCourse(courseId));
        let itemsByChapter: ChapterWithItems[] = [];

        try {
          const chaptersPayload = chaptersResponseSchema.parse(await fetchChapters(courseId));
          itemsByChapter = await Promise.all(
            chaptersPayload.chapters.map(async (chapter) => {
              const payload = chapterItemsResponseSchema.parse(
                await fetchChapterItems(courseId, chapter.id)
              );
              return { ...chapter, items: payload.items };
            })
          );
        } catch {
          itemsByChapter = [];
        }

        if (!cancelled) {
          setCourse(coursePayload.course);
          setChapters(itemsByChapter);
        }
      } catch {
        if (!cancelled) {
          navigate({ to: "/courses", replace: true });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [courseId, navigate]);

  if (!course || !chapters) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={24} aria-label={t("common.loading")} />
      </div>
    );
  }

  return (
    <CourseDetailClient
      course={course}
      chapters={chapters}
      currentUserId={session.user?.id ?? null}
    />
  );
}
