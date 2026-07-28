import { Link } from "@/i18n/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";
import { AudioLines, Ear, Wind } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Props = {
  params: Promise<{ locale: string }>;
};

type ToolEntry = {
  href: string;
  titleKey: "pitchEcho" | "pitchPractice" | "recorder";
  descKey: "pitchEchoDesc" | "pitchPracticeDesc" | "recorderDesc";
  icon: LucideIcon;
};

const TOOLS: ToolEntry[] = [
  { href: "/pitch-echo", titleKey: "pitchEcho", descKey: "pitchEchoDesc", icon: AudioLines },
  { href: "/pitch-practice", titleKey: "pitchPractice", descKey: "pitchPracticeDesc", icon: Ear },
  { href: "/recorder", titleKey: "recorder", descKey: "recorderDesc", icon: Wind },
];

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");

  return (
    <div className="min-h-screen bg-background-secondary">
      <header className="border-b border-border bg-card shadow-sm">
        <Container size="2xl" padding="sm" className="flex h-14 items-center justify-between">
          <Link
            href="/"
            className="text-sm font-semibold text-foreground transition-colors hover:text-primary-600"
          >
            {t("brand")}
          </Link>
          <LanguageSwitcher />
        </Container>
      </header>

      <Container size="2xl" padding="sm" className="py-10">
        <div className="flex flex-col items-center gap-8">
          <div className="text-center">
            <Heading level="h1" className="text-3xl">
              {t("title")}
            </Heading>
          </div>
          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map(({ href, titleKey, descKey, icon: Icon }) => (
              <Link key={href} href={href} className="block h-full">
                <Card
                  variant="default"
                  padding="lg"
                  className="group h-full hover:-translate-y-0.5 hover:shadow-primary"
                >
                  <div className="flex h-full flex-col gap-3">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-primary-100 text-primary-600 transition-colors group-hover:bg-primary-200">
                      <Icon className="h-6 w-6" />
                    </span>
                    <div className="flex flex-col gap-1">
                      <Heading level="h3">{t(titleKey)}</Heading>
                      <p className="text-sm text-muted-foreground">{t(descKey)}</p>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}
