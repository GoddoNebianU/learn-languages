"use client";

/**
 * GrammarChapterView — single-chapter renderer for /grammar/[language]/[chapter].
 *
 * Renders one grammar page (title + subtitle + sections). Navigation is
 * route-based: prev/next are <Link> to sibling chapter routes, back is a
 * <Link> to /grammar/[language]. The print button calls window.print()
 * (which prints just this chapter — much cleaner than the previous
 * single-page-with-anchors approach).
 *
 * Client component only because of the print button's window.print().
 * All navigation is server-rendered <Link>.
 */

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card } from "@goddonebianu/design-system/card";
import { VStack } from "@goddonebianu/design-system/stack";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import {
  ChevronLeft,
  ChevronRight,
  Printer,
  ArrowLeft,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import type {
  GrammarManifestEntry,
  GrammarPage,
} from "@/lib/grammar/grammar-schema";
import { GrammarContent } from "./GrammarContent";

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
  const t = useTranslations("grammar");

  const handlePrint = () => window.print();

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <IconButton aria-label={t("back")}>
          <Link
            href={`/grammar/${language}`}
            className="inline-flex items-center"
          >
            <ChevronLeft size={20} />
          </Link>
        </IconButton>
        <IconButton onClick={handlePrint} aria-label={t("print")}>
          <Printer size={18} />
        </IconButton>
      </div>

      <PageHeader
        title={page.title.zh}
        subtitle={page.subtitle}
      />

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
          aria-label={t("chapterNav")}
          className="mt-6 flex items-center justify-between gap-2"
        >
          {prevEntry ? (
            <ChapterLink
              direction="prev"
              href={`/grammar/${language}/${prevEntry.id}`}
              label={t("previous")}
              title={prevEntry.zh}
            />
          ) : (
            <span />
          )}
          <Link
            href={`/grammar/${language}`}
            className="rounded px-3 py-2 text-sm text-gray-600 transition-colors hover:bg-primary-50 hover:text-primary-700"
          >
            {t("back")}
          </Link>
          {nextEntry ? (
            <ChapterLink
              direction="next"
              href={`/grammar/${language}/${nextEntry.id}`}
              label={t("next")}
              title={nextEntry.zh}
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
  href: string;
  label: string;
  title: string;
}

function ChapterLink({ direction, href, label, title }: ChapterLinkProps) {
  const isPrev = direction === "prev";
  return (
    <Link
      href={href}
      className={
        "group flex items-center gap-1.5 rounded px-2 py-1 text-sm text-gray-600 transition-colors hover:bg-primary-50 hover:text-primary-700 " +
        (isPrev ? "text-left" : "text-right")
      }
      aria-label={`${label}: ${title}`}
    >
      {isPrev && (
        <ChevronLeft size={16} className="shrink-0 text-gray-400 group-hover:text-primary-600" />
      )}
      <span className="flex flex-col">
        <span className="text-[0.65rem] uppercase tracking-wide text-gray-400">
          {label}
        </span>
        <span className="leading-snug">{title}</span>
      </span>
      {!isPrev && (
        <ChevronRight size={16} className="shrink-0 text-gray-400 group-hover:text-primary-600" />
      )}
    </Link>
  );
}
