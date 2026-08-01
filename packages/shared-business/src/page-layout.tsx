/* ==========================================================================
 * page-layout.tsx — page shell variants shared across lernu.cc apps
 *
 * Extracted from learn-languages' src/components/ui/PageLayout.tsx.
 * The "lesson" variant (max-w-4xl) stays local to learn-languages because it
 * is domain-specific. This shared module exports the three general-purpose
 * variants that every app reuses: centered-card, full-width, fullscreen.
 *
 * Each variant provides:
 *   - min-h-[var(--page-min-h)]  : fills the viewport below the navbar.
 *   - bg-white                   : opaque background so Cards float above
 *                                  via shadow-xl (the page-level bg is on
 *                                  the layout main wrapper, not here).
 *
 * Tokens --page-min-h comes from @lernu/shared-business/globals.css.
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

  // fullscreen
  return (
    <div className={cn("min-h-[var(--page-min-h)] bg-white", className)}>
      {children}
    </div>
  );
}
