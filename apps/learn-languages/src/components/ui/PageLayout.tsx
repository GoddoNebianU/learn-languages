/**
 * PageLayout - 页面布局组件
 *
 * 三个通用变体（centered-card / full-width / fullscreen）从
 * @lernu/shared-business/page-layout re-export。「lesson」变体
 * （max-w-4xl）是 learn-languages 专属，在本地定义。
 */
import { PageLayout as SharedPageLayout } from "@lernu/shared-business/page-layout";
import { Container } from "@goddonebianu/design-system/container";
import { cn } from "@goddonebianu/design-system/cn";

// re-export 共享变体类型 + 基础组件，使已有导入
// （`import { PageLayout } from "@/components/ui/PageLayout"`）保持不变。
export { SharedPageLayout };
export type PageLayoutVariant = "centered-card" | "lesson" | "full-width" | "fullscreen";

const alignClasses = {
  center: "items-center",
  start: "items-start",
  end: "items-end",
} as const;

interface PageLayoutProps {
  children: React.ReactNode;
  className?: string;
  variant?: PageLayoutVariant;
  align?: "center" | "start" | "end";
}

export function PageLayout({
  children,
  className,
  variant = "centered-card",
  align = "start",
}: PageLayoutProps) {
  if (variant === "lesson") {
    return (
      <div
        className={cn(
          "flex min-h-[var(--page-min-h)] justify-center overflow-x-hidden bg-white px-4 py-6",
          alignClasses[align],
          className
        )}
      >
        <div className="w-full max-w-6xl">{children}</div>
      </div>
    );
  }

  // 三个标准变体委托给共享组件。
  return (
    <SharedPageLayout variant={variant} align={align} className={className}>
      {children}
    </SharedPageLayout>
  );
}
