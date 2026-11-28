import { useTranslation } from "@lernu/i18n/react";
import { Check, Languages } from "lucide-react";

import { buttonVariants } from "@goddonebianu/design-system/button";
import { cn } from "@goddonebianu/design-system/cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@goddonebianu/design-system/dropdown-menu";

import {
  LOCALE_LABELS,
  normalizeLocale,
  SUPPORTED_LOCALES,
  type Locale,
} from "@lernu/i18n/locales";

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const active = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);

  function switchLocale(locale: Locale) {
    if (locale === active) return;
    i18n.changeLanguage(locale);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "text-foreground-secondary hover:text-foreground",
          )}
          aria-label={t("shared.LanguageSwitcher.switchLanguage")}
        >
          <Languages size={20} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {SUPPORTED_LOCALES.map((locale) => (
          <DropdownMenuItem
            key={locale}
            lang={locale}
            data-active={locale === active}
            onSelect={() => switchLocale(locale)}
            className="justify-between gap-3"
          >
            <span>{LOCALE_LABELS[locale]}</span>
            {locale === active ? (
              <Check
                size={16}
                className="text-primary-500"
                aria-hidden="true"
              />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
