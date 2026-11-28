import { Check, ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";

import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { HStack } from "@goddonebianu/design-system/stack";

interface LessonActionBarProps {
  isFirst: boolean;
  isLast: boolean;
  onPrev: () => void;
  onNext: () => void;
  isLoggedIn: boolean;
  viewed: boolean;
  completed: boolean;
  streak: number | null;
  marking: boolean;
  onMarkComplete: () => void;
}

/** Bottom bar: section navigation + viewed/completed status + streak. */
export function LessonActionBar({
  isFirst,
  isLast,
  onPrev,
  onNext,
  isLoggedIn,
  viewed,
  completed,
  streak,
  marking,
  onMarkComplete,
}: LessonActionBarProps) {
  const { t } = useTranslation();

  return (
    <div className="mt-2 grid grid-cols-2 items-center gap-3 border-t border-gray-200 pt-4 sm:grid-cols-[auto_1fr_auto]">
      <div className="order-2 justify-self-start sm:order-none">
        <Button variant="secondary" size="sm" onClick={onPrev} disabled={isFirst} className="gap-1">
          <ChevronLeft size={16} />
          {t("courses.lesson.prevSection")}
        </Button>
      </div>

      <HStack
        gap={3}
        align="center"
        justify="center"
        wrap
        className="order-1 col-span-2 sm:order-none sm:col-span-1"
      >
        {isLoggedIn && streak !== null && (
          <HStack gap={1} align="center" className="text-sm font-medium text-gray-500">
            <Flame size={16} className="text-orange-500" aria-hidden="true" />
            <span>{t("courses.lesson.streakCount", { count: streak })}</span>
          </HStack>
        )}

        {completed ? (
          <Badge variant="success" size="lg" className="gap-1 px-3 py-1.5">
            <Check size={14} />
            {t("courses.lesson.completed")}
          </Badge>
        ) : (
          <HStack gap={2} align="center">
            {isLoggedIn && viewed && (
              <Badge variant="neutral" size="md">
                {t("courses.lesson.viewed")}
              </Badge>
            )}
            <Button
              variant="default"
              size="sm"
              loading={marking}
              onClick={onMarkComplete}
              className="gap-1"
            >
              <Check size={14} />
              {t("courses.lesson.markComplete")}
            </Button>
          </HStack>
        )}
      </HStack>

      <div className="order-3 justify-self-end sm:order-none">
        <Button variant="secondary" size="sm" onClick={onNext} disabled={isLast} className="gap-1">
          {t("courses.lesson.nextSection")}
          <ChevronRight size={16} />
        </Button>
      </div>
    </div>
  );
}
