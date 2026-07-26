"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { useTransition } from "react";

const LANGUAGES: { code: Locale; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "zh", label: "中文" },
];

export function LanguageSwitcher() {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("langSwitch");
  const [, startTransition] = useTransition();

  const switchTo = (next: Locale) => {
    if (next === locale) return;
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  };

  return (
    <div className="flex items-center gap-1 text-sm">
      {LANGUAGES.map(({ code }, index) => (
        <span key={code} className="flex items-center">
          {index > 0 && <span className="mx-1 text-gray-300">/</span>}
          <button
            className={cn(
              locale === code
                ? "font-medium text-gray-800"
                : "text-gray-400 transition-colors hover:text-gray-600"
            )}
            onClick={() => switchTo(code)}
          >
            {t(code)}
          </button>
        </span>
      ))}
    </div>
  );
}
