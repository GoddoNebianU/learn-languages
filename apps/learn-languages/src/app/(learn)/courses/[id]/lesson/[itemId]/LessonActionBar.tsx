"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@goddonebianu/design-system/button";
import { HStack } from "@goddonebianu/design-system/stack";

interface LessonActionBarProps {
  isFirst: boolean;
  isLast: boolean;
  onPrev: () => void;
  onNext: () => void;
}

export function LessonActionBar({ isFirst, isLast, onPrev, onNext }: LessonActionBarProps) {
  const t = useTranslations("courses.lesson");

  return (
    <HStack justify="between" align="center" wrap className="mt-2 border-t border-gray-200 pt-4">
      <Button variant="secondary" size="sm" onClick={onPrev} disabled={isFirst} className="gap-1">
        <ChevronLeft size={16} />
        {t("prevSection")}
      </Button>

      <Button variant="secondary" size="sm" onClick={onNext} disabled={isLast} className="gap-1">
        {t("nextSection")}
        <ChevronRight size={16} />
      </Button>
    </HStack>
  );
}
