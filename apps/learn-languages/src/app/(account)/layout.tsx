import { PageLayout } from "@/components/ui/PageLayout";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  // full-width：settings 使用 GitHub 式双栏外壳，共享 layout 同时包裹 api-docs + profile。
  return <PageLayout variant="full-width">{children}</PageLayout>;
}
