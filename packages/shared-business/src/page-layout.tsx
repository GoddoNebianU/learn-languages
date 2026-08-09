/* ==========================================================================
 * page-layout.tsx — lernu.cc 各 app 共享的页面外壳变体
 *
 * 从 learn-languages 的 src/components/ui/PageLayout.tsx 抽取而来。
 * "lesson" 变体（max-w-4xl）仍是 learn-languages 本地所有，因为它属于
 * 领域特定逻辑。本共享模块导出每个 app 都复用的三个通用变体：
 * centered-card、full-width、fullscreen。
 *
 * 每个变体都提供：
 *   - min-h-[var(--page-min-h)]  : 填满导航栏下方的视口。
 *   - bg-white                   : 不透明背景，使 Card 通过
 *                                  shadow-xl 浮起（页面级背景在
 *                                  布局的 main 外壳上，不在此处）。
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
  align = "start",
}: PageLayoutProps) {
  if (variant === "centered-card") {
    return (
      <div
        className={cn(
          "flex min-h-[var(--page-min-h)] justify-center overflow-x-hidden bg-white px-4 py-6",
          alignClasses[align],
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
