"use client";

import { ChevronLeft, ChevronRight, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/design-system/badge";
import { Button } from "@/design-system/button";
import { HStack } from "@/design-system/stack";

interface LessonActionBarProps {
  isFirst: boolean;
  isLast: boolean;
  completed: boolean;
  markingDone: boolean;
  onPrev: () => void;
  onNext: () => void;
  onComplete: () => void;
}

export function LessonActionBar({
  isFirst,
  isLast,
  completed,
  markingDone,
  onPrev,
  onNext,
  onComplete,
}: LessonActionBarProps) {
  const t = useTranslations("courses.lesson");

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
      <Button variant="light" size="sm" onClick={onPrev} disabled={isFirst} className="gap-1">
        <ChevronLeft size={16} />
        {t("prevSection")}
      </Button>

      {completed ? (
        <Badge variant="success" className="gap-1 px-4 py-2 text-sm">
          <Check size={16} /> {t("completed")}
        </Badge>
      ) : (
        <Button variant="primary" size="sm" loading={markingDone} onClick={onComplete} className="gap-1.5">
          <Check size={14} />
          {t("markComplete")}
        </Button>
      )}

      <Button variant="light" size="sm" onClick={onNext} disabled={isLast} className="gap-1">
        {t("nextSection")}
        <ChevronRight size={16} />
      </Button>
    </div>
  );
}
