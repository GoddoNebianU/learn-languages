/**
 * /grammar/[language] —— 单语言的章节目录。
 *
 * 服务器组件。按 kind（outlines + tables）分组渲染 manifest，
 * 每章一个 <Link>。每个链接指向 /grammar/[language]/[chapter]（单章路由）。
 *
 * 替换之前的单页锚点方案 —— 单章路由见 [chapter]/page.tsx。
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@goddonebianu/design-system/card";
import { getUyghurManifest } from "@/lib/grammar/grammar-data";
import type { GrammarManifestEntry } from "@/lib/grammar/grammar-schema";
import { GRAMMAR_LANGUAGES } from "../grammar-languages";

export const dynamicParams = false;
export const dynamic = "force-dynamic";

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

export default async function GrammarLanguageIndexPage({
  params,
}: {
  params: Promise<{ language: string }>;
}) {
  const { language } = await params;

  if (language !== "uyghur") {
    notFound();
  }

  const t = await getTranslations("grammar");
  const manifest = getUyghurManifest();

  return (
    <>
      <PageHeader title={t("uyghurTitle")} subtitle={t("uyghurSubtitle")} />

      <div className="grid gap-6 md:grid-cols-2">
        <ManifestGroup title={t("outlines")} entries={manifest.outlines} language={language} />
        <ManifestGroup title={t("tables")} entries={manifest.tables} language={language} />
      </div>
    </>
  );
}

interface ManifestGroupProps {
  title: string;
  entries: GrammarManifestEntry[];
  language: string;
}

function ManifestGroup({ title, entries, language }: ManifestGroupProps) {
  return (
    <Card variant="bordered" padding="md">
      <h2 className="mb-3 border-b border-gray-200 pb-2 text-sm font-semibold tracking-wide text-gray-700 uppercase">
        {title}
      </h2>
      <ul className="space-y-1">
        {entries.map((entry) => (
          <li key={entry.id}>
            <Link
              href={`/grammar/${language}/${entry.id}`}
              className="group block rounded px-2 py-1.5 transition-colors hover:bg-primary-50"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-gray-800 group-hover:text-primary-700">
                  {entry.zh}
                </span>
                <span dir="rtl" className="font-ug text-xs text-gray-400">
                  {entry.ug}
                </span>
              </div>
              {entry.desc && <p className="mt-0.5 text-xs text-gray-500">{entry.desc}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
