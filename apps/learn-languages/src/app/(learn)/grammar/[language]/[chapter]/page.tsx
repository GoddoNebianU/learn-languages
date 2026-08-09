/**
 * /grammar/[language]/[chapter] —— 单章语法页。
 *
 * 服务器组件外壳 —— 负责：
 * - `generateStaticParams`：可用语言与其 manifest 条目的笛卡尔积
 *   （当前 1 语言 × 23 章 = 23 个预渲染页面）。
 * - `generateMetadata`：从章节的 manifest 条目取页面标题。
 * - 章节查找：在 manifest 中找条目（用于 prev/next 兄弟）、解析页面数据、
 *   未知时 404。
 *
 * 实际渲染委托给 `GrammarChapterView`，由它处理返回按钮、打印、
 * prev/next 导航（渲染为 <Link>）。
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
