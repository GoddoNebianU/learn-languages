"use client";

/**
 * Segmented - 动画分段控件
 *
 * iOS 风格：muted 胶囊轨道 + 凸起的白色滑块，切换时平滑滑动到选中段。
 * 纯展示层，零业务耦合；尺寸走 CVA variants，图标由消费端传入已定尺寸的 ReactNode。
 *
 * @example
 * ```tsx
 * import { Segmented } from "@goddonebianu/design-system/segmented";
 *
 * <Segmented
 *   size="lg"
 *   options={[
 *     { value: "single", label: t("singleMode"), icon: <Square className="h-5 w-5" /> },
 *     { value: "wall", label: t("wallMode"), icon: <LayoutGrid className="h-5 w-5" /> },
 *   ]}
 *   value={viewMode}
 *   onChange={setViewMode}
 * />
 * ```
 */

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";
import { focusRing } from "./_shared";

export const segmentedSizeVariants = cva("", {
  variants: {
    size: {
      sm: "h-8 text-sm",
      default: "h-10 text-base",
      lg: "h-12 text-base",
    },
  },
  defaultVariants: { size: "default" },
});

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
}

export interface SegmentedProps<T extends string> extends VariantProps<
  typeof segmentedSizeVariants
> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function Segmented<T extends string>(
  props: SegmentedProps<T>,
): React.ReactElement {
  const { options, value, onChange, size, className } = props;
  const n = options.length;
  const activeIndex = options.findIndex((option) => option.value === value);

  return (
    <div
      role="group"
      className={cn(
        "relative inline-flex rounded-full bg-muted p-1",
        segmentedSizeVariants({ size }),
        className,
      )}
    >
      {/* 滑动指示器：仅当 value 命中选项时渲染（activeIndex>=0），left+width 过渡实现滑块移动 */}
      {activeIndex >= 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 rounded-full bg-background shadow transition-[left,width] duration-300 ease-out"
          style={{
            left: `calc(${(activeIndex * 100) / n}% + 4px)`,
            width: `calc(${100 / n}% - 8px)`,
          }}
        />
      )}
      {options.map((option) => {
        const selected = activeIndex >= 0 && option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative z-10 inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 font-semibold transition-colors duration-200",
              focusRing,
              selected
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
