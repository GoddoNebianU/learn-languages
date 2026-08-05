import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

// Static gap lookup map for Tailwind v4 JIT compatibility
// (complete literal class strings required — dynamic interpolation is invisible to JIT)
const GAP_MAP: Record<number, string> = {
  0: "gap-0",
  1: "gap-1",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  5: "gap-5",
  6: "gap-6",
  7: "gap-7",
  8: "gap-8",
  9: "gap-9",
  10: "gap-10",
  11: "gap-11",
  12: "gap-12",
  14: "gap-14",
  16: "gap-16",
  20: "gap-20",
  24: "gap-24",
  28: "gap-28",
  32: "gap-32",
  36: "gap-36",
  40: "gap-40",
  44: "gap-44",
  48: "gap-48",
  52: "gap-52",
  56: "gap-56",
  60: "gap-60",
  64: "gap-64",
  72: "gap-72",
  80: "gap-80",
  96: "gap-96",
};

/**
 * Stack 变体样式
 */
const stackVariants = cva(
  // 基础样式
  "flex",
  {
    variants: {
      direction: {
        column: "flex-col",
        row: "flex-row",
      },
      align: {
        start: "items-start",
        center: "items-center",
        end: "items-end",
        stretch: "items-stretch",
      },
      justify: {
        start: "justify-start",
        center: "justify-center",
        end: "justify-end",
        between: "justify-between",
      },
      wrap: {
        true: "flex-wrap",
        false: "flex-nowrap",
      },
    },
    defaultVariants: {
      direction: "column",
      align: "start",
      justify: "start",
      wrap: false,
    },
  },
);

interface StackProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof stackVariants> {
  children: React.ReactNode;
  gap?: number | string;
  inline?: boolean;
}

function Stack({
  direction = "column",
  align = "start",
  justify = "start",
  wrap = false,
  gap,
  inline = false,
  className,
  style,
  children,
  ...props
}: StackProps) {
  // Mapped numeric gaps (GAP_MAP hit) render as static classes (JIT-safe).
  // Non-map numeric gaps (e.g. gap={13}) and non-empty string gaps (e.g.
  // gap="2rem") render via inline style because dynamic `gap-[...]` classes are
  // invisible to Tailwind v4's JIT scanner (dead class → 0 gap). Inline style
  // takes precedence over consumer className `gap-*` overrides; currently no
  // consumer relies on that (only gap={6}/{8} in use repo-wide), documented in
  // AGENTS.md by another task.
  const gapClass =
    typeof gap === "number" ? (GAP_MAP[gap] ?? undefined) : undefined;
  const gapStyle =
    typeof gap === "number"
      ? GAP_MAP[gap] === undefined
        ? ({ gap: `${gap * 0.25}rem` } as const)
        : undefined
      : typeof gap === "string" && gap !== ""
        ? ({ gap } as const)
        : undefined;

  return (
    <div
      className={cn(
        stackVariants({ direction, align, justify, wrap }),
        gapClass,
        inline && "inline-flex",
        className,
      )}
      style={gapStyle ? { ...style, ...gapStyle } : style}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * VStack - 垂直堆叠组件（快捷方式）
 */
export type VStackProps = Omit<StackProps, "direction">;

export function VStack(props: VStackProps) {
  return <Stack direction="column" {...props} />;
}

/**
 * HStack - 水平堆叠组件（快捷方式）
 */
export type HStackProps = Omit<StackProps, "direction">;

export function HStack(props: HStackProps) {
  return <Stack direction="row" {...props} />;
}
