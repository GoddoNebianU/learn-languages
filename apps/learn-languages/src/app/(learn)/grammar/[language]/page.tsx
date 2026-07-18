/**
 * /grammar/[language] — single-page grammar reference for one language.
 *
 * Server component shell — handles:
 * - `generateStaticParams`: prerenders only the languages flagged
 *   `available` in `grammar-languages.ts` (currently just Uyghur).
 * - `generateMetadata`: page title / description for SEO.
 * - language dispatch: today only Uyghur has a data loader; any other
 *   slug 404s via `notFound()`.
 *
 * The actual rendering is delegated to `GrammarViewClient`, which
 * receives the full book (pages + manifest) as serializable props.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  getUyghurAllPages,
  getUyghurManifest,
} from "@/lib/grammar/grammar-data";
import { GRAMMAR_LANGUAGES } from "../grammar-languages";
import { GrammarViewClient } from "./GrammarViewClient";

export const dynamicParams = false;

export function generateStaticParams() {
  return GRAMMAR_LANGUAGES.filter((lang) => lang.available).map((lang) => ({
    language: lang.value,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ language: string }>;
}): Promise<Metadata> {
  const { language } = await params;
  if (language !== "uyghur") return {};
  const t = await getTranslations("grammar");
  return {
    title: t("uyghurTitle"),
    description: t("uyghurSubtitle"),
  };
}

export default async function GrammarLanguagePage({
  params,
}: {
  params: Promise<{ language: string }>;
}) {
  const { language } = await params;

  if (language !== "uyghur") {
    notFound();
  }

  const pages = getUyghurAllPages();
  const manifest = getUyghurManifest();

  return <GrammarViewClient pages={pages} manifest={manifest} />;
}
