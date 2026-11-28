import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  FileText,
  GraduationCap,
  Layers,
  ListChecks,
  MessagesSquare,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import { Progress } from "@goddonebianu/design-system/progress";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { HStack, VStack } from "@goddonebianu/design-system/stack";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { useAuthToast } from "@/lib/use-auth-toast";
import {
  courseProgressSchema,
  enrollmentSchema,
  type ChapterWithItems,
  type PublicCourse,
} from "@/features/courses/types";
import { RatingSection } from "@/features/courses/components/rating-section";
import { CommentSection } from "@/features/courses/components/comment-section";

interface CourseDetailClientProps {
  course: PublicCourse;
  chapters: ChapterWithItems[];
  currentUserId: string | null;
}

function ItemTypeIcon({ type }: { type: string }) {
  if (type === "ARTICLE") return <FileText size={16} />;
  if (type === "DIALOGUE") return <MessagesSquare size={16} />;
  if (type === "EXERCISE") return <ListChecks size={16} />;
  return <BookOpen size={16} />;
}

export function CourseDetailClient({ course, chapters, currentUserId }: CourseDetailClientProps) {
  const { t } = useTranslation();
  const { handleResultMessage } = useAuthToast();
  const [enrolled, setEnrolled] = useState(false);
  const [enrollLoading, setEnrollLoading] = useState(true);
  const [togglingEnroll, setTogglingEnroll] = useState(false);
  const [progress, setProgress] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!currentUserId) {
      setEnrollLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const result = await callAction<unknown>("checkEnrollment", { courseId: course.id });
      const data = parseActionData(enrollmentSchema, result);
      if (!cancelled) {
        setEnrolled(data?.enrolled ?? false);
        setEnrollLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [course.id, currentUserId]);

  useEffect(() => {
    if (!currentUserId) return;
    let cancelled = false;
    (async () => {
      try {
        const result = await callAction<unknown>("getCourseProgress", { courseId: course.id });
        const data = parseActionData(courseProgressSchema, result);
        if (cancelled) return;
        if (data) {
          const map: Record<string, string> = {};
          for (const item of data.items) map[item.id] = item.status;
          setProgress(map);
        }
      } catch {
        if (!cancelled) toast.error(t("common.loadFailed"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [course.id, currentUserId, t]);

  const handleToggleEnroll = async () => {
    setTogglingEnroll(true);
    try {
      const result = await callAction(enrolled ? "unenrollCourse" : "enrollCourse", {
        courseId: course.id,
      });
      if (result.success) {
        setEnrolled((previous) => !previous);
        toast.success(enrolled ? t("courses.detail.unenrolled") : t("courses.detail.enrolled"));
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      toast.error(t("common.loadFailed"));
    } finally {
      setTogglingEnroll(false);
    }
  };

  const totalItems = chapters.reduce((sum, chapter) => sum + chapter.items.length, 0);
  const doneItems = Object.values(progress).filter((status) => status === "COMPLETED").length;

  return (
    <VStack gap={6} align="stretch">
      <Card variant="bordered" padding="lg" className="flex flex-col gap-4">
        <HStack align="start" justify="between" wrap>
          <VStack gap={2} align="start" className="flex-1">
            <HStack gap={2} wrap>
              {course.language && <Badge variant="info">{course.language}</Badge>}
              {course.learnerLanguage && <Badge variant="neutral">{course.learnerLanguage}</Badge>}
            </HStack>
            <h1 className="text-2xl font-bold text-gray-900 md:text-3xl">{course.title}</h1>
            {course.description && (
              <p className="text-sm text-gray-600 md:text-base">{course.description}</p>
            )}
          </VStack>
          <HStack gap={2} align="center">
            {currentUserId ? (
              enrollLoading ? (
                <Spinner size={18} aria-label={t("common.loading")} />
              ) : (
                <Button
                  variant={enrolled ? "secondary" : "default"}
                  onClick={() => void handleToggleEnroll()}
                  disabled={togglingEnroll}
                  loading={togglingEnroll}
                >
                  <GraduationCap size={16} />
                  {enrolled ? t("courses.detail.unenroll") : t("courses.detail.enroll")}
                </Button>
              )
            ) : null}
          </HStack>
        </HStack>
      </Card>

      {chapters.length === 0 ? (
        <Card variant="bordered" padding="lg">
          <EmptyState title={t("courses.detail.noContent")} />
        </Card>
      ) : (
        <VStack gap={3} align="stretch">
          {currentUserId && (
            <Progress
              variant="success"
              value={totalItems > 0 ? (doneItems / totalItems) * 100 : 0}
              size="sm"
              showLabel={false}
              className="flex-1"
            />
          )}
          {chapters.map((chapter, index) => {
            const singleItem = chapter.items.length === 1 ? chapter.items[0] : null;

            if (singleItem) {
              const titlesDiffer = chapter.title !== singleItem.title;
              const status = progress[singleItem.id];
              return (
                <Card key={chapter.id} variant="bordered" padding="none">
                  <div className="flex items-center">
                    <Link
                      to="/courses/$id/lesson/$itemId"
                      params={{ id: course.id, itemId: singleItem.id }}
                      className="flex flex-1 items-center gap-3 px-5 py-4 transition-colors hover:bg-gray-50"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          status === "COMPLETED"
                            ? "bg-success-100 text-success-700"
                            : "bg-primary-100 text-primary-700"
                        }`}
                      >
                        {status === "COMPLETED" ? (
                          <CheckCircle2 size={16} className="text-success-500" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <BookOpen size={16} className="shrink-0 text-gray-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-gray-900">
                          {singleItem.title}
                        </span>
                        {titlesDiffer && (
                          <span className="block text-xs text-gray-400">{chapter.title}</span>
                        )}
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-gray-300" />
                    </Link>
                    <a
                      href={`/memorize?course=${course.id}&lesson=${singleItem.id}`}
                      className="flex shrink-0 items-center gap-1.5 border-l border-gray-100 px-4 py-4 text-sm font-medium text-primary-600 transition-colors hover:bg-primary-50"
                    >
                      <Layers size={16} />
                      <span className="hidden sm:inline">{t("courses.detail.studyVocab")}</span>
                    </a>
                  </div>
                </Card>
              );
            }

            return (
              <Card key={chapter.id} variant="bordered" padding="none">
                <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-700">
                    {index + 1}
                  </span>
                  <span className="flex-1 font-semibold text-gray-900">{chapter.title}</span>
                  <Badge variant="neutral">
                    {t("courses.detail.lessonsCount", { count: chapter.items.length })}
                  </Badge>
                  <a
                    href={`/memorize?course=${course.id}&chapter=${chapter.id}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary-50 px-3 py-1.5 text-sm font-medium text-primary-700 transition-colors hover:bg-primary-100"
                  >
                    <Layers size={16} />
                    <span className="hidden sm:inline">{t("courses.detail.studyVocab")}</span>
                  </a>
                </div>

                {chapter.items.length === 0 ? (
                  <p className="px-5 py-3 text-sm text-gray-400">
                    {t("courses.detail.noLessonsInChapter")}
                  </p>
                ) : (
                  <VStack gap={0} align="stretch">
                    {chapter.items.map((item) => (
                      <Link
                        key={item.id}
                        to="/courses/$id/lesson/$itemId"
                        params={{ id: course.id, itemId: item.id }}
                        className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-gray-50"
                      >
                        <span className="text-gray-400">
                          <ItemTypeIcon type={item.type} />
                        </span>
                        <span className="flex-1 text-sm font-medium text-gray-800">
                          {item.title}
                        </span>
                        <ChevronRight size={16} className="text-gray-300" />
                      </Link>
                    ))}
                  </VStack>
                )}
              </Card>
            );
          })}
        </VStack>
      )}

      <div className="border-t border-gray-200 pt-6">
        <h2 className="mb-4 text-lg font-bold text-gray-900">{t("courses.ratings")}</h2>
        <RatingSection courseId={course.id} />
      </div>

      <div className="border-t border-gray-200 pt-6">
        <h2 className="mb-4 text-lg font-bold text-gray-900">{t("courses.discussion")}</h2>
        <CommentSection courseId={course.id} currentUserId={currentUserId} />
      </div>
    </VStack>
  );
}
