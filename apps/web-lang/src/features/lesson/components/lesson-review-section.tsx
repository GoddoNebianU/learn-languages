import { Check } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";

import { Badge } from "@goddonebianu/design-system/badge";
import { VStack } from "@goddonebianu/design-system/stack";

import { CommentSection } from "@/features/courses/components/comment-section";

interface LessonReviewSectionProps {
  courseId: string;
  lessonId: string;
  currentUserId: string | null;
  completed: boolean;
}

/** Review tab: completion status + lesson-scoped comments. */
export function LessonReviewSection({
  courseId,
  lessonId,
  currentUserId,
  completed,
}: LessonReviewSectionProps) {
  const { t } = useTranslation();

  return (
    <VStack gap={6} align="stretch">
      {completed && (
        <div className="flex justify-center pt-2">
          <Badge variant="success" size="lg" className="gap-1 px-4 py-2 text-sm">
            <Check size={16} />
            {t("courses.lesson.completed")}
          </Badge>
        </div>
      )}
      <CommentSection courseId={courseId} chapterItemId={lessonId} currentUserId={currentUserId} />
    </VStack>
  );
}
