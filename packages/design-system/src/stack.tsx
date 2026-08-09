import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

// 静态 gap 查找表，用于兼容 Tailwind v4 JIT
// （必须使用完整字面量 class 字符串——动态插值对 JIT 不可见）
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
  // 命中 GAP_MAP 的数值 gap 渲染为静态 class（JIT 安全）。
  // 不在表中的数值 gap（如 gap={13}）和非空字符串 gap（如
  // gap="2rem"）通过内联 style 渲染，因为动态 `gap-[...]` class 对
  // Tailwind v4 的 JIT 扫描器不可见（死 class → 0 间距）。内联 style
  // 优先级高于消费端 className 的 `gap-*` 覆盖；当前没有消费端依赖该
  // 覆盖（全仓库仅使用 gap={6}/{8}），详见 AGENTS.md（另一任务记录）。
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
