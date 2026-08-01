import type { ReactNode } from "react";
import { PageLayout } from "@lernu/shared-business/page-layout";

/**
 * Centered-card layout for the (auth) route group. Uses the shared PageLayout
 * primitive (variant="centered-card") — identical to learn-languages' auth
 * pages.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <PageLayout variant="centered-card">{children}</PageLayout>;
}
