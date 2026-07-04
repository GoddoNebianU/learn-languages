/**
 * PageLayout - 页面布局组件
 *
 * 使用 Design System 重写的页面布局组件
 */
import { Container } from "@/design-system/container";
import { cn } from "@/utils/cn";

type PageLayoutVariant = "centered-card" | "full-width" | "fullscreen";

interface PageLayoutProps {
  children: React.ReactNode;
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
  align = "center",
}: PageLayoutProps) {
  if (variant === "centered-card") {
    return (
      <div
        className={cn(
          "flex min-h-[var(--page-min-h)] justify-start bg-white px-4 py-6",
          alignClasses[align],
          className
        )}
      >
        <div className="w-full max-w-2xl compact:max-w-7xl">
          {children}
        </div>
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

  return <div className={cn("min-h-[var(--page-min-h)] bg-white", className)}>{children}</div>;
}
