/**
 * PageLayout - 页面布局组件
 *
 * 三个通用变体（centered-card / full-width / fullscreen）从
 * @lernu/shared-business/page-layout re-export。「lesson」变体
 * （max-w-6xl）是 learn-languages 专属，在本地定义。
 *
 * align 不设本地默认值、原样透传：缺省时由共享端按变体解析
 * （centered-card → 双轴居中，其余 → start），保证本 app 与其他
 * app 的同变体行为一致。lesson 分支在本地解析自己的默认（start）。
 */
import { PageLayout as SharedPageLayout } from "@lernu/shared-business/page-layout";
import { cn } from "@goddonebianu/design-system/cn";

// re-export 共享变体类型 + 基础组件，使已有导入
// （`import { PageLayout } from "@/components/ui/PageLayout"`）保持不变。
type PageLayoutVariant = "centered-card" | "lesson" | "full-width" | "fullscreen";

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

  // 三个标准变体委托给共享组件。align 传 undefined 时共享端按变体解析默认。
  return (
    <SharedPageLayout variant={variant} align={align} className={className}>
      {children}
    </SharedPageLayout>
  );
}
