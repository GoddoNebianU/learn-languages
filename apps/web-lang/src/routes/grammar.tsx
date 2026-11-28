/**
 * /grammar —— 语言选择网格。
 */
import { Link, createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { Badge } from "@goddonebianu/design-system/badge";
import { Card } from "@goddonebianu/design-system/card";

import { PageHeader } from "@goddonebianu/design-system/page-header";
import { GRAMMAR_LANGUAGES } from "@/lib/grammar-languages";
import { learnLayoutRoute } from "@/routes/_learn";

export const grammarRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "grammar",
  component: GrammarIndexPage,
  head: () => ({
    meta: [{ title: "Grammar | Learn Languages" }],
  }),
});

function GrammarIndexPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader title={t("grammar.chooseLanguage")} subtitle={t("grammar.chooseLanguageHint")} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {GRAMMAR_LANGUAGES.map((lang) => {
          const content = (
            <Card
              variant="bordered"
              padding="md"
              className={
                "flex h-full flex-col items-center justify-center text-center transition-all " +
                (lang.available ? "hover:border-primary-300 hover:shadow-md" : "opacity-70")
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
                {t(`grammar.${lang.value}`)}
              </span>
              {!lang.available && (
                <Badge variant="neutral" size="sm" className="mt-2">
                  {t("grammar.comingSoon")}
                </Badge>
              )}
            </Card>
          );

          return lang.available ? (
            <Link
              key={lang.value}
              to="/grammar/$language"
              params={{ language: lang.value }}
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
