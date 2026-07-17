import { PageLayout } from "@/components/ui/PageLayout";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  // full-width: settings uses a GitHub-style two-column shell, and the shared
  // layout wraps api-docs + profile too.
  return <PageLayout variant="full-width">{children}</PageLayout>;
}
