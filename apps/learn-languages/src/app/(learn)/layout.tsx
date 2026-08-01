import { PageLayout } from "@/components/ui/PageLayout";

export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return <PageLayout variant="lesson">{children}</PageLayout>;
}
