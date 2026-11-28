/**
 * `/courses/$id/lesson/$itemId` route body: loads the validated course + item,
 * redirects missing course/item to their list pages, then mounts the reader.
 */
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { HStack, VStack } from "@goddonebianu/design-system/stack";

import { useSession } from "@/lib/queries";
import { LessonView } from "@/features/lesson/components/lesson-view";
import { loadLesson } from "@/features/lesson/lib/load-lesson";

interface LessonPageProps {
  courseId: string;
  itemId: string;
}

export function LessonPage({ courseId, itemId }: LessonPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const query = useQuery({
    queryKey: ["lesson", courseId, itemId],
    queryFn: () => loadLesson(courseId, itemId),
    retry: false,
    staleTime: 60_000,
  });
  const result = query.data;

  useEffect(() => {
    if (!result) return;
    if (result.kind === "course-missing") {
      void navigate({ to: "/courses", replace: true });
    } else if (result.kind === "item-missing") {
      void navigate({ to: "/courses/$id", params: { id: courseId }, replace: true });
    }
  }, [result, navigate, courseId]);

  if (query.isError) {
    return (
      <Card variant="bordered" padding="lg">
        <VStack gap={4} align="center">
          <p className="text-sm text-gray-500">{t("common.loadFailed")}</p>
          <HStack gap={2} align="center">
            <Button variant="secondary" onClick={() => void query.refetch()}>
              {t("common.errors.tryAgain")}
            </Button>
            <Button variant="ghost" onClick={() => void navigate({ to: "/courses" })}>
              {t("courses.title")}
            </Button>
          </HStack>
        </VStack>
      </Card>
    );
  }

  if (!result || query.isPending || result.kind !== "lesson") {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={24} aria-label={t("common.loading")} />
      </div>
    );
  }

  return (
    <>
      <div className="mb-4">
        <Link
          to="/courses/$id"
          params={{ id: courseId }}
          className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-primary-500"
        >
          <ChevronLeft size={16} />
          {t("courses.backTo", { title: result.course.title })}
        </Link>
      </div>
      <LessonView
        key={result.lesson.id}
        lesson={result.lesson}
        courseTitle={result.course.title}
        courseId={courseId}
        courseLanguage={result.course.language}
        currentUserId={session.user?.id ?? null}
      />
    </>
  );
}
