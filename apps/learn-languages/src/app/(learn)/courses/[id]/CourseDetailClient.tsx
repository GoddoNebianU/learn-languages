"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronRight,
  CheckCircle2,
  FileText,
  GraduationCap,
  Layers,
  MessagesSquare,
  ListChecks,
} from "lucide-react";
import { toast } from "sonner";
import { useAuthToast } from "@/hooks/useAuthToast";
import { safeActionLoad } from "@/lib/action-loader";
import { Badge } from "@goddonebianu/design-system/badge";
import { Card } from "@goddonebianu/design-system/card";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { Progress } from "@goddonebianu/design-system/progress";
import { RatingSection } from "./RatingSection";
import { CommentSection } from "./CommentSection";
import { useTranslations } from "next-intl";
import {
  actionCheckEnrollment,
  actionEnrollCourse,
  actionUnenrollCourse,
} from "@/modules/course/course-enrollment-action";
import type {
  ActionOutputChapter,
  ActionOutputChapterItem,
  ActionOutputCourse,
} from "@/modules/course/course-action-dto";

interface CourseDetailClientProps {
  course: ActionOutputCourse;
  chapters: (ActionOutputChapter & { items: ActionOutputChapterItem[] })[];
  currentUserId: string | null;
}

export function CourseDetailClient({ course, chapters, currentUserId }: CourseDetailClientProps) {
  const t = useTranslations("courses.detail");
  const tc = useTranslations("courses");
  const tCommon = useTranslations("common");
  const { handleResultMessage } = useAuthToast();
  const [enrolled, setEnrolled] = useState(false);
  const [enrollLoading, setEnrollLoading] = useState(true);
  const [togglingEnroll, setTogglingEnroll] = useState(false);
  const [progress, setProgress] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!currentUserId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync course data from server props on mount
      setEnrollLoading(false);
      return;
    }
    void safeActionLoad(actionCheckEnrollment(course.id), (data) =>
      setEnrolled(data.enrolled)
    ).finally(() => setEnrollLoading(false));
  }, [course.id, currentUserId]);

  useEffect(() => {
    if (!currentUserId) return;
    import("@/modules/course/course-progress-action")
      .then(({ actionGetCourseProgress }) => {
        void safeActionLoad(
          actionGetCourseProgress(course.id),
          (data) => {
            const map: Record<string, string> = {};
            for (const item of data.items) map[item.id] = item.status;
            setProgress(map);
          },
          { onError: () => toast.error(tCommon("loadFailed")) }
        );
      })
      .catch((e) => console.warn(`[CourseDetailClient] dynamic import failed: ${e}`));
  }, [course.id, currentUserId, tCommon]);

  const handleToggleEnroll = async () => {
    setTogglingEnroll(true);
    const action = enrolled ? actionUnenrollCourse : actionEnrollCourse;
    const result = await action({ courseId: course.id });
    setTogglingEnroll(false);
    if (result.success) {
      setEnrolled(!enrolled);
      toast.success(enrolled ? t("unenrolled") : t("enrolled"));
    } else {
      handleResultMessage(result.message);
    }
  };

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
                <Spinner size={18} aria-label={tCommon("loading")} />
              ) : (
                <button
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                    enrolled
                      ? "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      : "bg-primary-500 text-white hover:bg-primary-600"
                  } ${togglingEnroll ? "opacity-50" : ""}`}
                  onClick={handleToggleEnroll}
                  disabled={togglingEnroll}
                >
                  <GraduationCap size={16} />
                  {enrolled ? t("unenroll") : t("enroll")}
                </button>
              )
            ) : null}
          </HStack>
        </HStack>
      </Card>

      {chapters.length === 0 ? (
        <Card variant="bordered" padding="lg">
          <EmptyState title={t("noContent")} />
        </Card>
      ) : (
        <VStack gap={3} align="stretch">
          {currentUserId &&
            (() => {
              const total = chapters.reduce((acc, ch) => acc + ch.items.length, 0);
              const done = Object.values(progress).filter((s) => s === "completed").length;
              return (
                <Progress
                  variant="success"
                  value={total > 0 ? (done / total) * 100 : 0}
                  size="sm"
                  showLabel={false}
                  className="flex-1"
                />
              );
            })()}
          {chapters.map((chapter, idx) => {
            const singleItem = chapter.items.length === 1 ? chapter.items[0] : null;

            if (singleItem) {
              const titlesDiffer = chapter.title !== singleItem.title;
              const status = progress[singleItem.id];
              return (
                <Card key={chapter.id} variant="bordered" padding="none">
                  <div className="flex items-center">
                    <Link
                      href={`/courses/${course.id}/lesson/${singleItem.id}`}
                      className="flex flex-1 items-center gap-3 px-5 py-4 transition-colors hover:bg-gray-50"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          status === "completed"
                            ? "bg-success-100 text-success-700"
                            : "bg-primary-100 text-primary-700"
                        }`}
                      >
                        {status === "completed" ? (
                          <CheckCircle2 size={16} className="text-success-500" />
                        ) : (
                          idx + 1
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
                    <Link
                      href={`/memorize?course=${course.id}&lesson=${singleItem.id}`}
                      className="flex shrink-0 items-center gap-1.5 border-l border-gray-100 px-4 py-4 text-sm font-medium text-primary-600 transition-colors hover:bg-primary-50"
                    >
                      <Layers size={16} />
                      <span className="hidden sm:inline">{t("studyVocab")}</span>
                    </Link>
                  </div>
                </Card>
              );
            }

            return (
              <Card key={chapter.id} variant="bordered" padding="none">
                <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-700">
                    {idx + 1}
                  </span>
                  <span className="flex-1 font-semibold text-gray-900">{chapter.title}</span>
                  <Badge variant="neutral">
                    {t("lessonsCount", { count: chapter.items.length })}
                  </Badge>
                  <Link
                    href={`/memorize?course=${course.id}&chapter=${chapter.id}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary-50 px-3 py-1.5 text-sm font-medium text-primary-700 transition-colors hover:bg-primary-100"
                  >
                    <Layers size={16} />
                    <span className="hidden sm:inline">{t("studyVocab")}</span>
                  </Link>
                </div>

                {chapter.items.length === 0 ? (
                  <p className="px-5 py-3 text-sm text-gray-400">{t("noLessonsInChapter")}</p>
                ) : (
                  <VStack gap={0} align="stretch">
                    {chapter.items.map((item) => (
                      <Link
                        key={item.id}
                        href={`/courses/${course.id}/lesson/${item.id}`}
                        className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-gray-50"
                      >
                        <span className="text-gray-400">
                          {item.type === "LESSON" ? (
                            <BookOpen size={16} />
                          ) : item.type === "ARTICLE" ? (
                            <FileText size={16} />
                          ) : item.type === "DIALOGUE" ? (
                            <MessagesSquare size={16} />
                          ) : item.type === "EXERCISE" ? (
                            <ListChecks size={16} />
                          ) : (
                            <BookOpen size={16} />
                          )}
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
        <h2 className="mb-4 text-lg font-bold text-gray-900">{tc("ratings")}</h2>
        <RatingSection courseId={course.id} />
      </div>

      <div className="border-t border-gray-200 pt-6">
        <h2 className="mb-4 text-lg font-bold text-gray-900">{tc("discussion")}</h2>
        <CommentSection courseId={course.id} currentUserId={currentUserId} />
      </div>
    </VStack>
  );
}
