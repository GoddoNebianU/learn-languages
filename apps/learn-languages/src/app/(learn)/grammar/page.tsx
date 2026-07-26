/**
 * /grammar — language selection grid.
 *
 * Server component (per Plan Q1 recommendation). Renders one tile per
 * supported language. Available languages link to their detail page;
 * unavailable ones show a "coming soon" badge.
 *
 * Replaces the old `"use client"` version — no client JS shipped for
 * navigation, hover handled via CSS only.
 */

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@goddonebianu/design-system/badge";
import { Card } from "@goddonebianu/design-system/card";
import { GRAMMAR_LANGUAGES } from "./grammar-languages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("grammar");
  return {
    title: t("title"),
    description: t("subtitle"),
  };
}

export default async function GrammarIndexPage() {
  const t = await getTranslations("grammar");

  return (
    <>
      <PageHeader title={t("chooseLanguage")} subtitle={t("chooseLanguageHint")} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {GRAMMAR_LANGUAGES.map((lang) => {
          const content = (
            <Card
              variant="bordered"
              padding="md"
              className={
                "flex h-full flex-col items-center justify-center text-center transition-all " +
                (lang.available
                  ? "hover:border-primary-300 hover:shadow-md"
                  : "opacity-70")
              }
            >
              <span
                className="mb-2 block text-3xl font-bold sm:text-4xl"
                style={{ color: lang.color }}
                dir="auto"
              >
                {lang.label}
              </span>
              <span className="text-sm text-gray-600 sm:text-base">
                {t(lang.value as "uyghur" | "english" | "japanese" | "esperanto")}
              </span>
              {!lang.available && (
                <Badge variant="neutral" size="sm" className="mt-2">
                  {t("comingSoon")}
                </Badge>
              )}
            </Card>
          );

          return lang.available ? (
            <Link
              key={lang.value}
              href={`/grammar/${lang.value}`}
              className="block h-full"
            >
              {content}
            </Link>
          ) : (
            <div key={lang.value} className="h-full">
              {content}
            </div>
          );
        })}
      </div>
    </>
  );
}
