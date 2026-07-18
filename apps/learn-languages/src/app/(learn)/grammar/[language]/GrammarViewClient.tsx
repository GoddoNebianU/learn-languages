"use client";

/**
 * GrammarViewClient — full-page client container for one grammar book.
 *
 * Renders: back button → page header → collapsible TOC → chapter cards
 * (one per page, each with its sections) → optional prev/next chapter
 * navigation at the bottom of each card.
 *
 * Client component because it needs:
 * - useState for TOC collapse + active chapter state
 * - useEffect to register a `beforeprint` listener that scrolls to top
 *   (prevents printing only the bottom half when the user clicked an
 *   anchor first)
 *
 * Data is passed in from the server page as plain JSON-serializable
 * props — no client-side fetching, no loading state.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Card } from "@/design-system/card";
import { VStack } from "@/design-system/stack";
import { IconButton } from "@/design-system/icon-button";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Printer,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import type {
  GrammarManifest,
  GrammarPage,
} from "@/lib/grammar/grammar-schema";
import { GrammarContent } from "./GrammarContent";
import { GrammarToc } from "./GrammarToc";

interface GrammarViewClientProps {
  pages: GrammarPage[];
  manifest: GrammarManifest;
}

const SCROLL_OFFSET_PX = 80;

export function GrammarViewClient({ pages, manifest }: GrammarViewClientProps) {
  const t = useTranslations("grammar");
  const router = useRouter();
  const [tocOpen, setTocOpen] = useState(true);

  // Print scroll-fix — see module docstring. Runs once on mount.
  useEffect(() => {
    const handleBeforePrint = () => window.scrollTo(0, 0);
    window.addEventListener("beforeprint", handleBeforePrint);
    return () => window.removeEventListener("beforeprint", handleBeforePrint);
  }, []);

  const handleBack = () => router.push("/grammar");

  const handlePrint = () => window.print();

  const scrollToPage = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.scrollBy({ top: -SCROLL_OFFSET_PX, behavior: "smooth" });
    }
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <IconButton onClick={handleBack} aria-label={t("back")}>
          <ChevronLeft size={20} />
        </IconButton>
        <IconButton onClick={handlePrint} aria-label={t("print")}>
          <Printer size={18} />
        </IconButton>
      </div>

      <PageHeader title={t("uyghurTitle")} subtitle={t("uyghurSubtitle")} />

      <Card variant="bordered" padding="md" className="mb-8">
        <button
          type="button"
          onClick={() => setTocOpen((v) => !v)}
          aria-expanded={tocOpen}
          aria-controls="grammar-toc"
          className="flex w-full items-center justify-between text-left"
        >
          <h2 className="text-lg font-semibold text-gray-800">{t("toc")}</h2>
          {tocOpen ? (
            <ChevronsDownUp size={18} className="text-gray-400" />
          ) : (
            <ChevronsUpDown size={18} className="text-gray-400" />
          )}
        </button>
        {tocOpen && (
          <div id="grammar-toc" className="mt-4">
            <GrammarToc outlines={manifest.outlines} tables={manifest.tables} />
          </div>
        )}
      </Card>

      <VStack gap={8}>
        {pages.map((page, i) => {
          const prev = i > 0 ? pages[i - 1] : null;
          const next = i < pages.length - 1 ? pages[i + 1] : null;
          return (
            <Card
              key={page.id}
              id={page.id}
              variant="bordered"
              padding="lg"
              className="scroll-mt-20"
            >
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
                  <section
                    key={si}
                    id={`${page.id}-s${si}`}
                    className="scroll-mt-20"
                  >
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

              {(prev || next) && (
                <nav
                  aria-label={t("chapterNav")}
                  className="mt-6 flex items-center justify-between gap-2 border-t border-gray-200 pt-3"
                >
                  {prev ? (
                    <ChapterLink
                      direction="prev"
                      label={t("previous")}
                      title={prev.title.zh}
                      onClick={() => scrollToPage(prev.id)}
                    />
                  ) : (
                    <span />
                  )}
                  {next ? (
                    <ChapterLink
                      direction="next"
                      label={t("next")}
                      title={next.title.zh}
                      onClick={() => scrollToPage(next.id)}
                    />
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </Card>
          );
        })}
      </VStack>
    </>
  );
}

interface ChapterLinkProps {
  direction: "prev" | "next";
  label: string;
  title: string;
  onClick: () => void;
}

function ChapterLink({ direction, label, title, onClick }: ChapterLinkProps) {
  const isPrev = direction === "prev";
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "group flex items-center gap-1.5 rounded px-2 py-1 text-sm text-gray-600 transition-colors hover:bg-primary-50 hover:text-primary-700 " +
        (isPrev ? "text-left" : "text-right")
      }
      aria-label={`${label}: ${title}`}
    >
      {isPrev && <ChevronLeft size={16} className="shrink-0 text-gray-400 group-hover:text-primary-600" />}
      <span className="flex flex-col">
        <span className="text-[0.65rem] uppercase tracking-wide text-gray-400">
          {label}
        </span>
        <span className="leading-snug">{title}</span>
      </span>
      {!isPrev && <ChevronRight size={16} className="shrink-0 text-gray-400 group-hover:text-primary-600" />}
    </button>
  );
}
