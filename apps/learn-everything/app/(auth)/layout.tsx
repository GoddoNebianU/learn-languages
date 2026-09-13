import type { ReactNode } from "react";
import { PageLayout } from "@lernu/shared-business/page-layout";

/**
 * Centered-card layout for the (auth) route group. The shared PageLayout
 * contract centers this variant on both axes (vertical via items-center,
 * horizontal via AuthFormShell's own mx-auto) — no per-page wiring needed.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <PageLayout variant="centered-card">{children}</PageLayout>;
}
