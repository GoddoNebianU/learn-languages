"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Button } from "@goddonebianu/design-system/button";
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
    <div className="flex items-center gap-1">
      {LANGUAGES.map(({ code }) => (
        <Button
          key={code}
          variant="ghost"
          size="sm"
          selected={locale === code}
          onClick={() => switchTo(code)}
          aria-pressed={locale === code}
        >
          {t(code)}
        </Button>
      ))}
    </div>
  );
}
