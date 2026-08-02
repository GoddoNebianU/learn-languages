/**
 * /grammar/[language]/[chapter] — single-chapter grammar page.
 *
 * Server component shell — handles:
 * - `generateStaticParams`: cross-product of available languages and
 *   their manifest entries (currently 1 language × 23 chapters = 23
 *   prerendered pages).
 * - `generateMetadata`: page title from the chapter's manifest entry.
 * - chapter lookup: find the entry in the manifest (for prev/next
 *   siblings), parse the page data, 404 if unknown.
 *
 * The actual rendering is delegated to `GrammarChapterView`, which
 * handles back button, print, prev/next navigation as <Link>s.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getUyghurManifest, getUyghurPage } from "@/lib/grammar/grammar-data";
import { GRAMMAR_LANGUAGES } from "../../grammar-languages";
import { GrammarChapterView } from "../GrammarChapterView";

export const dynamicParams = false;
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  const params: { language: string; chapter: string }[] = [];
  for (const lang of GRAMMAR_LANGUAGES.filter((l) => l.available)) {
    if (lang.value !== "uyghur") continue; // future: dispatch per language
    const manifest = getUyghurManifest();
    for (const entry of [...manifest.outlines, ...manifest.tables]) {
      params.push({ language: lang.value, chapter: entry.id });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ language: string; chapter: string }>;
}): Promise<Metadata> {
  const { language, chapter } = await params;
  if (language !== "uyghur") return {};

  const manifest = getUyghurManifest();
  const all = [...manifest.outlines, ...manifest.tables];
  const entry = all.find((e) => e.id === chapter);
  if (!entry) return {};

  return {
    title: entry.zh,
    description: entry.desc,
  };
}

export default async function GrammarChapterPage({
  params,
}: {
  params: Promise<{ language: string; chapter: string }>;
}) {
  const { language, chapter } = await params;
  if (language !== "uyghur") {
    notFound();
  }

  const manifest = getUyghurManifest();
  const all = [...manifest.outlines, ...manifest.tables];
  const idx = all.findIndex((e) => e.id === chapter);
  if (idx === -1) {
    notFound();
  }

  const prevEntry = idx > 0 ? all[idx - 1] : undefined;
  const nextEntry = idx < all.length - 1 ? all[idx + 1] : undefined;

  const page = getUyghurPage(chapter);
  if (!page) {
    notFound();
  }

  return (
    <GrammarChapterView
      language={language}
      page={page}
      prevEntry={prevEntry}
      nextEntry={nextEntry}
    />
  );
}
