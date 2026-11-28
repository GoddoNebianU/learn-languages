/**
 * PageLayout —— 三个页面外壳变体。
 *
 * - `lesson`（max-w-6xl）：学习页，对应旧 `(learn)` 路由组。
 * - `full-width`：账号页，对应旧 `(account)` 路由组（Container 7xl）。
 * - `centered-card`：认证/资料页，对应旧 `(auth)` 路由组（max-w-2xl 居中）。
 *
 * token --page-min-h 来自本 app 的 styles.css（= 100dvh - navbar）。
 */
import type { ReactNode } from "react";
import { Container } from "@goddonebianu/design-system/container";
import { cn } from "@goddonebianu/design-system/cn";

export type PageLayoutVariant = "centered-card" | "lesson" | "full-width";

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
  if (variant === "lesson") {
    return (
      <div
        className={cn(
          "flex min-h-[var(--page-min-h)] justify-center overflow-x-hidden bg-white px-4 py-6",
          alignClasses[align ?? "start"],
          className
        )}
      >
        <div className="w-full max-w-6xl">{children}</div>
      </div>
    );
  }

  if (variant === "full-width") {
    return (
      <div className={cn("min-h-[var(--page-min-h)] bg-white px-4 py-6", className)}>
        <Container size="7xl">{children}</Container>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex min-h-[var(--page-min-h)] justify-center overflow-x-hidden bg-white px-4 py-6",
        alignClasses[align ?? "center"],
        className
      )}
    >
      <div className="w-full max-w-2xl">{children}</div>
    </div>
  );
}
