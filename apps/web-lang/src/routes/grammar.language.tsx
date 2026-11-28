/**
 * /grammar/$language —— 单语言的章节目录。
 */
import { Link, createRoute, notFound } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { Card } from "@goddonebianu/design-system/card";

import { PageHeader } from "@goddonebianu/design-system/page-header";
import { getUyghurManifest } from "@/lib/grammar/grammar-data";
import type { GrammarManifestEntry } from "@/lib/grammar/grammar-schema";
import { learnLayoutRoute } from "@/routes/_learn";

export const grammarLanguageRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "grammar/$language",
  beforeLoad: ({ params }) => {
    if (params.language !== "uyghur") throw notFound();
  },
  component: GrammarLanguagePage,
});

function GrammarLanguagePage() {
  const { language } = grammarLanguageRoute.useParams();
  const { t } = useTranslation();
  const manifest = getUyghurManifest();

  return (
    <>
      <PageHeader title={t("grammar.uyghurTitle")} subtitle={t("grammar.uyghurSubtitle")} />

      <div className="grid gap-6 md:grid-cols-2">
        <ManifestGroup
          title={t("grammar.outlines")}
          entries={manifest.outlines}
          language={language}
        />
        <ManifestGroup title={t("grammar.tables")} entries={manifest.tables} language={language} />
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
              to="/grammar/$language/$chapter"
              params={{ language, chapter: entry.id }}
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
