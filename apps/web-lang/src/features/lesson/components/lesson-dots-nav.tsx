import { useRef, type KeyboardEvent } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { VStack } from "@goddonebianu/design-system/stack";
import { Text } from "@goddonebianu/design-system/text";
import { cn } from "@goddonebianu/design-system/cn";

import type { SectionMeta, TabId } from "@/features/lesson/types";

interface LessonDotsNavProps {
  sections: SectionMeta[];
  active: TabId;
  visited: Set<TabId>;
  onChange: (id: TabId) => void;
}

export function LessonDotsNav({ sections, active, visited, onChange }: LessonDotsNavProps) {
  const { t } = useTranslation();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusTab = (index: number) => {
    const next = (index + sections.length) % sections.length;
    const target = sections[next];
    if (!target) return;
    tabRefs.current[next]?.focus();
    onChange(target.id);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      focusTab(currentIndex + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      focusTab(currentIndex - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusTab(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusTab(sections.length - 1);
    }
  };

  const activeLabel = sections.find((section) => section.id === active)?.labelKey;

  return (
    <VStack gap={1} align="center" className="py-2 select-none">
      <div
        role="tablist"
        aria-label={t("courses.lesson.sections")}
        className="flex items-center justify-center gap-3"
      >
        {sections.map((section, index) => {
          const isActive = section.id === active;
          const isVisited = visited.has(section.id);
          return (
            <button
              key={section.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`lesson-tab-${section.id}`}
              aria-selected={isActive}
              aria-controls={`lesson-panel-${section.id}`}
              aria-label={t(`courses.lesson.${section.labelKey}`)}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(section.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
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
        {activeLabel ? t(`courses.lesson.${activeLabel}`) : ""}
      </Text>
    </VStack>
  );
}
