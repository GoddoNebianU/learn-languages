import { Link, createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";
import { AudioLines, Ear, Music4, Wind } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";

import { rootRoute } from "@/routes/root";

type ToolTo = "/pitch-echo" | "/pitch-practice" | "/recorder" | "/tin-whistle";

interface ToolEntry {
  href: ToolTo;
  titleKey: string;
  descKey: string;
  icon: LucideIcon;
}

const TOOLS: ToolEntry[] = [
  {
    href: "/pitch-echo",
    titleKey: "home.pitchEcho",
    descKey: "home.pitchEchoDesc",
    icon: AudioLines,
  },
  {
    href: "/pitch-practice",
    titleKey: "home.pitchPractice",
    descKey: "home.pitchPracticeDesc",
    icon: Ear,
  },
  {
    href: "/recorder",
    titleKey: "home.recorder",
    descKey: "home.recorderDesc",
    icon: Wind,
  },
  {
    href: "/tin-whistle",
    titleKey: "home.tinWhistle",
    descKey: "home.tinWhistleDesc",
    icon: Music4,
  },
];

export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: HomePage,
});

function HomePage() {
  const { t } = useTranslation();

  return (
    <Container size="2xl" padding="sm" className="py-10">
      <div className="flex flex-col items-center gap-8">
        <div className="text-center">
          <Heading level="h1" className="text-3xl">
            {t("home.title")}
          </Heading>
        </div>
        <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TOOLS.map(({ href, titleKey, descKey, icon: Icon }) => (
            <Link key={href} to={href} className="block h-full">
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
                    <p className="text-sm text-muted-foreground">
                      {t(descKey)}
                    </p>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </Container>
  );
}
