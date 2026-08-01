"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { VStack } from "@goddonebianu/design-system/stack";
import { Text } from "@goddonebianu/design-system/text";
import { cn } from "@goddonebianu/design-system/cn";
import type { TabId, SectionMeta } from "./types";

interface LessonDotsNavProps {
  sections: SectionMeta[];
  active: TabId;
  visited: Set<TabId>;
  onChange: (id: TabId) => void;
}

export function LessonDotsNav({ sections, active, visited, onChange }: LessonDotsNavProps) {
  const t = useTranslations("courses.lesson");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusTab = (index: number) => {
    const next = (index + sections.length) % sections.length;
    tabRefs.current[next]?.focus();
    onChange(sections[next].id);
  };

  const handleKeyDown = (e: React.KeyboardEvent, currentIndex: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      focusTab(currentIndex + 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      focusTab(currentIndex - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusTab(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusTab(sections.length - 1);
    }
  };

  const activeLabel = sections.find((s) => s.id === active)?.labelKey;

  return (
    <VStack gap={1} align="center" className="py-2 select-none">
      <div
        role="tablist"
        aria-label={t("sections")}
        className="flex items-center justify-center gap-3"
      >
        {sections.map((s, i) => {
          const isActive = s.id === active;
          const isVisited = visited.has(s.id);
          return (
            <button
              key={s.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              role="tab"
              id={`lesson-tab-${s.id}`}
              aria-selected={isActive}
              aria-controls={`lesson-panel-${s.id}`}
              aria-label={t(s.labelKey)}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(s.id)}
              onKeyDown={(e) => handleKeyDown(e, i)}
              className={cn(
                "h-2.5 w-2.5 rounded-full transition-all",
                "focus-visible:ring-2 focus-visible:ring-primary-400 focus-visible:ring-offset-2 focus-visible:outline-none",
                isActive && "scale-125 bg-primary-500",
                !isActive && isVisited && "bg-primary-300 hover:bg-primary-400",
                !isActive && !isVisited && "bg-gray-300 hover:bg-gray-400"
              )}
            />
          );
        })}
      </div>
      <Text size="sm" weight="medium" tone="muted" className="text-center">
        {activeLabel ? t(activeLabel) : ""}
      </Text>
    </VStack>
  );
}
