import { Link, createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { rootRoute } from "@/routes/root";

type HomeLinkTo =
  | "/translator"
  | "/text-speaker"
  | "/srt-player"
  | "/dictionary"
  | "/alphabet"
  | "/decks"
  | "/courses"
  | "/grammar";

interface LinkAreaProps {
  to: HomeLinkTo;
  name: string;
  description: string;
  color: string;
}

function LinkArea({ to, name, description, color }: LinkAreaProps) {
  return (
    <Link
      to={to}
      style={{ backgroundColor: color }}
      className="flex h-32 items-center transition-transform duration-200 hover:scale-105 md:h-64 md:justify-center"
    >
      <div className="m-8 text-white">
        <h1 className="text-3xl md:text-4xl">{name}</h1>
        <p className="md:text-xl">{description}</p>
      </div>
    </Link>
  );
}

export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: HomePage,
  head: () => ({
    meta: [
      { title: "Learn Languages — AI-Powered Language Learning" },
      {
        name: "description",
        content:
          "A modern language learning platform with AI-powered translation, dictionary, text-to-speech, and flashcard tools.",
      },
    ],
  }),
});

function HomePage() {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex min-h-[75dvh] w-full items-center justify-center bg-primary-500 text-white">
        <div className="mx-16 mb-16 md:mx-0 md:max-w-[75dvw] lg:max-w-[60dvw]">
          <h1 className="mb-8 text-6xl font-extrabold sm:text-7xl md:text-8xl lg:text-9xl">
            {t("home.title")}
          </h1>
          <p className="text-2xl font-medium md:text-5xl">{t("home.description")}</p>
        </div>
      </div>
      <div className="flex h-[25dvh] min-h-64 w-full flex-col items-center justify-center bg-white font-serif">
        <p className="text-3xl">{t("home.fortune.quote")}</p>
        <cite className="text-xl text-[#e9b353]">{t("home.fortune.author")}</cite>
      </div>
      <div className="flex h-32 w-full flex-col items-center justify-center bg-[#bbbbbb]">
        <div className="h-0 w-0 border-t-[30px] border-r-[40px] border-l-[40px] border-t-white border-r-transparent border-l-transparent"></div>
      </div>
      <div className="grid w-full grid-cols-1 grid-rows-9 bg-white md:grid-cols-3">
        <LinkArea
          to="/translator"
          name={t("home.translator.name")}
          description={t("home.translator.description")}
          color="#a56068"
        />
        <LinkArea
          to="/text-speaker"
          name={t("home.textSpeaker.name")}
          description={t("home.textSpeaker.description")}
          color="#578aad"
        />
        <LinkArea
          to="/srt-player"
          name={t("home.srtPlayer.name")}
          description={t("home.srtPlayer.description")}
          color="#3c988d"
        />
        <LinkArea
          to="/dictionary"
          name={t("home.dictionary.name")}
          description={t("home.dictionary.description")}
          color="#6a9c89"
        />
        <LinkArea
          to="/alphabet"
          name={t("home.alphabet.name")}
          description={t("home.alphabet.description")}
          color="#dd7486"
        />
        <LinkArea
          to="/decks"
          name={t("home.memorize.name")}
          description={t("home.memorize.description")}
          color="#cc9988"
        />
        <LinkArea
          to="/courses"
          name={t("home.courses.name")}
          description={t("home.courses.description")}
          color="#d4a056"
        />
        <LinkArea
          to="/grammar"
          name={t("home.grammar.name")}
          description={t("home.grammar.description")}
          color="#a890b0"
        />
      </div>
    </>
  );
}
