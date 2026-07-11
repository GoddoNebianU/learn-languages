"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/utils/cn";
import { grammarOptions, type GrammarLanguage } from "./grammar-options";

export default function GrammarPage() {
  const t = useTranslations("grammar");
  const router = useRouter();

  const languageLabels: Record<GrammarLanguage, string> = {
    uyghur: t("uyghur"),
    english: t("english"),
    japanese: t("japanese"),
    esperanto: t("esperanto"),
  };

  return (
    <>
      <PageHeader title={t("chooseLanguage")} subtitle={t("chooseLanguageHint")} />
      <div className="grid grid-cols-2 gap-4">
        {grammarOptions.map((option) => (
          <button
            key={option.value}
            onClick={() => option.available && router.push(`/grammar/${option.value}`)}
            disabled={!option.available}
            className={cn(
              "group rounded-lg border border-gray-200 bg-white p-4 text-center transition-all sm:border-2 sm:p-6",
              option.available
                ? "cursor-pointer hover:border-primary-300 hover:shadow-md"
                : "cursor-not-allowed opacity-60"
            )}
          >
            <span
              className="mb-2 block text-3xl font-bold sm:text-4xl"
              style={{ color: option.color }}
            >
              {option.label}
            </span>
            <span className="text-sm text-gray-600 sm:text-base">{languageLabels[option.value]}</span>
            {!option.available && (
              <span className="mt-2 inline-block rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-500">
                {t("comingSoon")}
              </span>
            )}
          </button>
        ))}
      </div>
    </>
  );
}
