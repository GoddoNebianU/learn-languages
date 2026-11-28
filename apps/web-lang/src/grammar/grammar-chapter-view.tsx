/**
 * GrammarChapterView —— 单章语法渲染器。
 *
 * 导航基于路由：prev/next 指向兄弟章节，返回指向 /grammar/$language。
 * 打印按钮调用 window.print()（只打印当前章节）。
 */
import { Link } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";

import { Card } from "@goddonebianu/design-system/card";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { VStack } from "@goddonebianu/design-system/stack";

import { PageHeader } from "@goddonebianu/design-system/page-header";
import { GrammarContent } from "@/grammar/grammar-content";
import type { GrammarManifestEntry, GrammarPage } from "@/lib/grammar/grammar-schema";

interface GrammarChapterViewProps {
  language: string;
  page: GrammarPage;
  prevEntry?: GrammarManifestEntry;
  nextEntry?: GrammarManifestEntry;
}

export function GrammarChapterView({
  language,
  page,
  prevEntry,
  nextEntry,
}: GrammarChapterViewProps) {
  const { t } = useTranslation();

  const handlePrint = () => window.print();

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/grammar/$language"
          params={{ language }}
          aria-label={t("grammar.back")}
          className="inline-flex items-center justify-center rounded-md p-2 text-foreground transition-colors hover:bg-muted"
        >
          <ChevronLeft size={20} />
        </Link>
        <IconButton onClick={handlePrint} aria-label={t("grammar.print")}>
          <Printer size={18} />
        </IconButton>
      </div>

      <PageHeader title={page.title.zh} subtitle={page.subtitle} />

      <Card variant="bordered" padding="lg">
        <header className="mb-4 border-b border-gray-200 pb-2">
          <h2 className="text-xl font-bold text-gray-800">
            <span>{page.title.zh}</span>
            <span
              dir="rtl"
              className="ml-2 align-baseline font-ug text-sm font-medium text-gray-500"
            >
              {page.title.ug}
            </span>
          </h2>
          <p className="mt-1 text-sm text-gray-600">{page.subtitle}</p>
        </header>

        <VStack gap={6}>
          {page.sections.map((section, si) => (
            <section key={si} id={`s${si}`} className="scroll-mt-20">
              <h3 className="mb-3 text-lg font-semibold text-gray-700">
                <span>{section.heading.zh}</span>
                <span
                  dir="rtl"
                  className="ml-2 align-baseline font-ug text-sm font-normal text-gray-400"
                >
                  {section.heading.ug}
                </span>
              </h3>
              <GrammarContent blocks={section.blocks} />
            </section>
          ))}
        </VStack>
      </Card>

      {(prevEntry || nextEntry) && (
        <nav
          aria-label={t("grammar.chapterNav")}
          className="mt-6 flex items-center justify-between gap-2"
        >
          {prevEntry ? (
            <ChapterLink
              direction="prev"
              language={language}
              entry={prevEntry}
              label={t("grammar.previous")}
            />
          ) : (
            <span />
          )}
          <Link
            to="/grammar/$language"
            params={{ language }}
            className="rounded px-3 py-2 text-sm text-gray-600 transition-colors hover:bg-primary-50 hover:text-primary-700"
          >
            {t("grammar.back")}
          </Link>
          {nextEntry ? (
            <ChapterLink
              direction="next"
              language={language}
              entry={nextEntry}
              label={t("grammar.next")}
            />
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

interface ChapterLinkProps {
  direction: "prev" | "next";
  language: string;
  entry: GrammarManifestEntry;
  label: string;
}

function ChapterLink({ direction, language, entry, label }: ChapterLinkProps) {
  const isPrev = direction === "prev";
  return (
    <Link
      to="/grammar/$language/$chapter"
      params={{ language, chapter: entry.id }}
      className={
        "group flex items-center gap-1.5 rounded px-2 py-1 text-sm text-gray-600 transition-colors hover:bg-primary-50 hover:text-primary-700 " +
        (isPrev ? "text-left" : "text-right")
      }
      aria-label={`${label}: ${entry.zh}`}
    >
      {isPrev && (
        <ChevronLeft size={16} className="shrink-0 text-gray-400 group-hover:text-primary-600" />
      )}
      <span className="flex flex-col">
        <span className="text-[0.65rem] tracking-wide text-gray-400 uppercase">{label}</span>
        <span className="leading-snug">{entry.zh}</span>
      </span>
      {!isPrev && (
        <ChevronRight size={16} className="shrink-0 text-gray-400 group-hover:text-primary-600" />
      )}
    </Link>
  );
}
