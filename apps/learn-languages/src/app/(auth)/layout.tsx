import { PageLayout } from "@/components/ui/PageLayout";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <PageLayout variant="centered-card" align="center">{children}</PageLayout>;
}
