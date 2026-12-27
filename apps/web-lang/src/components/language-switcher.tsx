import { Check, Languages } from "lucide-react";

import { buttonVariants } from "@/ui/button";
import { cn } from "@/ui/cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu";

import { t, language, changeLanguage, languages, type Locale } from "@/lib/i18n";

export function LanguageSwitcher() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "text-foreground-secondary hover:text-foreground"
          )}
          aria-label={t("shared.LanguageSwitcher.switchLanguage")}
        >
          <Languages size={20} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {(Object.keys(languages) as Locale[]).map((locale) => (
          <DropdownMenuItem
            key={locale}
            lang={locale}
            data-active={locale === language}
            onSelect={() => changeLanguage(locale)}
            className="justify-between gap-3"
          >
            <span>{languages[locale]}</span>
            {locale === language ? (
              <Check size={16} className="text-primary-500" aria-hidden="true" />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
