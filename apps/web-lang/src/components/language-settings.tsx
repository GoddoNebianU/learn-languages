import { useTranslation } from "@lernu/i18n/react";
import { Check, Languages } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@goddonebianu/design-system/dropdown-menu";
import { navbarIconButtonClassName } from "@goddonebianu/design-system/navbar";

import {
  LOCALE_LABELS,
  normalizeLocale,
  SUPPORTED_LOCALES,
  type Locale,
} from "@lernu/i18n/locales";

/**
 * 语言切换：`i18n.changeLanguage` 写 `locale` cookie 并 reload。
 */
export function LanguageSettings() {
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
          className={navbarIconButtonClassName}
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
              <Check size={16} className="text-primary-500" aria-hidden="true" />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
