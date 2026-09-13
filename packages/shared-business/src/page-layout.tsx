/* ==========================================================================
 * page-layout.tsx — lernu.cc 各 app 共享的页面外壳变体
 *
 * 从 learn-languages 的 src/components/ui/PageLayout.tsx 抽取而来。
 * "lesson" 变体（max-w-6xl）仍是 learn-languages 本地所有，因为它属于
 * 领域特定逻辑。本共享模块导出每个 app 都复用的三个通用变体：
 * centered-card、full-width、fullscreen。
 *
 * 每个变体都提供：
 *   - min-h-[var(--page-min-h)]  : 填满导航栏下方的视口。
 *   - bg-white                   : 不透明背景，使 Card 通过
 *                                  shadow-xl 浮起（页面级背景在
 *                                  布局的 main 外壳上，不在此处）。
 *
 * 居中契约（centered-card 专属，其余变体不受 align 影响）：
 *   - 垂直轴：align 缺省解析为 "center"（items-center），短内容悬浮于
 *     min-h 区域中央；显式传 align="start" 可回到顶部起排。
 *   - 水平轴：外层 justify-center 居中 max-w-2xl 列本身；列内比 672px
 *     窄的子元素需自带 mx-auto 居中（与 design-system Container 同款
 *     惯用法——参见 AuthFormShell）。
 *   - 护栏：alignClasses 必须保持字面量 map，禁止 items-${...} 字符串
 *     插值（Tailwind v4 JIT 扫描不到动态类名）。
 *
 * token --page-min-h 来自 @lernu/shared-business/globals.css。
 * ========================================================================== */
import type { ReactNode } from "react";
import { Container } from "@goddonebianu/design-system/container";
import { cn } from "@goddonebianu/design-system/cn";

export type PageLayoutVariant = "centered-card" | "full-width" | "fullscreen";

export interface PageLayoutProps {
  children: ReactNode;
  className?: string;
  variant?: PageLayoutVariant;
  align?: "center" | "start" | "end";
}

const alignClasses = {
  center: "items-center",
  start: "items-start",
  end: "items-end",
} as const;

export function PageLayout({
  children,
  className,
  variant = "centered-card",
  align,
}: PageLayoutProps) {
  if (variant === "centered-card") {
    const resolvedAlign = align ?? "center";
    return (
      <div
        className={cn(
          "flex min-h-[var(--page-min-h)] justify-center overflow-x-hidden bg-white px-4 py-6",
          alignClasses[resolvedAlign],
          className,
        )}
      >
        <div className="w-full max-w-2xl">{children}</div>
      </div>
    );
  }

  if (variant === "full-width") {
    return (
      <div
        className={cn(
          "min-h-[var(--page-min-h)] bg-white px-4 py-6",
          className,
        )}
      >
        <Container size="7xl">{children}</Container>
      </div>
    );
  }

  // 全屏
  return (
    <div className={cn("min-h-[var(--page-min-h)] bg-white", className)}>
      {children}
    </div>
  );
}
