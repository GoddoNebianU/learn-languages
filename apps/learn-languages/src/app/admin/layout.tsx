import { PageLayout } from "@/components/ui/PageLayout";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <PageLayout variant="full-width">{children}</PageLayout>;
}
