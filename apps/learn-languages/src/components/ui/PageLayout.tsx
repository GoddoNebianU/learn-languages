/**
 * PageLayout - 页面布局组件
 *
 * The three general-purpose variants (centered-card / full-width / fullscreen)
 * are re-exported from @lernu/shared-business/page-layout. The "lesson"
 * variant (max-w-4xl) is learn-languages-specific and defined locally.
 */
import { PageLayout as SharedPageLayout } from "@lernu/shared-business/page-layout";
import { Container } from "@goddonebianu/design-system/container";
import { cn } from "@goddonebianu/design-system/cn";

// Re-export the shared variant type + base component so existing imports
// (`import { PageLayout } from "@/components/ui/PageLayout"`) work unchanged.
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

  // Delegate the three standard variants to the shared component.
  return (
    <SharedPageLayout variant={variant} align={align} className={className}>
      {children}
    </SharedPageLayout>
  );
}
