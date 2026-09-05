"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Calculator, FileText, SlidersHorizontal, Zap, type LucideIcon } from "lucide-react";
import { Card } from "@goddonebianu/design-system/card";
import { Heading } from "@goddonebianu/design-system/heading";
import { Text } from "@goddonebianu/design-system/text";
import type { Subject } from "../data/types";
import type { FormulaView } from "../data/formula-registry";
import { withLocale } from "../config/i18n";

const SUBJECT_ICONS: Record<string, LucideIcon> = {
  dianci: Zap,
  zikong: SlidersHorizontal,
};

// formulaViews 消息键的静态索引（同 FormulaClient）：view.id → messages 点分 key。
// 用静态记录而非模板串，便于 i18n 死键检查的 constStrRecords 分支解析。
const VIEW_TITLE_KEYS: Record<string, string> = {
  fields: "fields.title",
  "zikong-formula": "zikong-formula.title",
};
const VIEW_SUBTITLE_KEYS: Record<string, string> = {
  fields: "fields.subtitle",
  "zikong-formula": "zikong-formula.subtitle",
};

interface HomeClientProps {
  syllabus: Subject[];
  formulaViews: FormulaView[];
}

export function HomeClient({ syllabus, formulaViews }: HomeClientProps) {
  const locale = useLocale();
  const t = useTranslations("home");
  const tFV = useTranslations("formulaViews");

  useEffect(() => {
    document.title = t("docTitle");
    document.documentElement.removeAttribute("data-subject");
  }, [t]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-col gap-2">
        <Heading level="h1">{t("title")}</Heading>
        <Text tone="muted" size="lg">
          {t("subtitle")}
        </Text>
      </div>

      <div className="flex flex-col gap-10">
        <section>
          <Heading level="h3" className="mb-4">
            {t("outlineSection")}
          </Heading>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {syllabus.map((s) => {
              const Icon = SUBJECT_ICONS[s.id] ?? FileText;
              return (
                <Link key={s.id} href={withLocale(locale, `/${s.id}/01`)} className="block">
                  <Card
                    variant="bordered"
                    clickable
                    padding="sm"
                    data-subject={s.id}
                    className="h-full"
                  >
                    <div className="flex flex-row items-center gap-3">
                      <Icon size={20} className="shrink-0 text-primary" />
                      <div className="flex flex-col gap-0.5">
                        <Text weight="semibold">{s.name}</Text>
                        <Text size="sm" tone="muted">
                          {t("chaptersCount", { count: s.chapters.length })}
                        </Text>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        <section>
          <Heading level="h3" className="mb-4">
            {t("formulaSection")}
          </Heading>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {formulaViews.map((v) => (
              <Link key={v.id} href={withLocale(locale, `/${v.routeName}`)} className="block">
                <Card variant="bordered" clickable padding="sm" className="h-full">
                  <div className="flex flex-row items-center gap-3">
                    <Calculator size={20} className="shrink-0 text-primary" />
                    <div className="flex flex-col gap-0.5">
                      <Text weight="semibold">{tFV(VIEW_TITLE_KEYS[v.id])}</Text>
                      <Text size="sm" tone="muted">
                        {tFV(VIEW_SUBTITLE_KEYS[v.id], {
                          formulaCount: v.data.formulas.length,
                          symbolCount: Object.keys(v.data.symbols).length,
                        })}
                      </Text>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <Heading level="h3" className="mb-4">
            {t("examplesSection")}
          </Heading>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Link href={withLocale(locale, "/examples")} className="block">
              <Card variant="bordered" clickable padding="sm" className="h-full">
                <div className="flex flex-row items-center gap-3">
                  <FileText size={20} className="shrink-0 text-primary" />
                  <div className="flex flex-col gap-0.5">
                    <Text weight="semibold">{t("examplesTitle")}</Text>
                    <Text size="sm" tone="muted">
                      {t("examplesSubtitle")}
                    </Text>
                  </div>
                </div>
              </Card>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
