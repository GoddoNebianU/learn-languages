"use client";
/* ==========================================================================
 * language-switcher.tsx — 8-locale dropdown shared across lernu.cc apps
 *
 * Two routing variants (the only structural axis along which the 5 apps'
 * original LanguageSettings differed):
 *   - "cookie"      : learn-everything / learn-languages / learn-music /
 *                     learn-together (cookie-based locale, no URL segment).
 *                     Switching = write `locale` cookie + reload.
 *   - "url-segment" : learn-sciences (URL [locale] segment, static export).
 *                     Switching = swap first URL segment + router.push.
 *
 * Reads aria-label via `useTranslations("shared.LanguageSwitcher")` (D19 —
 * shared-business is allowed next-intl coupling, unlike design-system).
 *
 * All 8 locales are baked into SUPPORTED_LOCALES + LOCALE_LABELS (this is the
 * invariant Metis + Oracle verified across all 5 apps; the per-app config/i18n
 * files describe the same set).
 * ========================================================================== */
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@goddonebianu/design-system/dropdown-menu";
import { navbarIconButtonClassName } from "@goddonebianu/design-system/navbar";

/** The 8 locales every lernu.cc app serves. Kept as a readonly tuple so the
 * consumer can narrow but the type stays assignable to `string`. */
export const SUPPORTED_LOCALES = [
  "en-US",
  "zh-CN",
  "ug-CN",
  "eo",
  "fr-FR",
  "es-ES",
  "it-IT",
  "de-DE",
] as const;

/** Native-name labels. The dropdown always shows the native name regardless
 * of the active locale (standard language-picker convention). */
export const LOCALE_LABELS: Record<(typeof SUPPORTED_LOCALES)[number], string> =
  {
    "en-US": "English",
    "zh-CN": "中文",
    "ug-CN": "ئۇيغۇرچە",
    eo: "Esperanto",
    "fr-FR": "Français",
    "es-ES": "Español",
    "it-IT": "Italiano",
    "de-DE": "Deutsch",
  };

/** Narrowing guard — useful when the consumer hands us a runtime string. */
export function isSupportedLocale(value: string): boolean {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export interface LanguageSwitcherProps {
  /**
   * "cookie"      — write `locale` cookie + window.location.reload()
   *                 (cookie-based apps: learn-everything / -languages /
   *                 -music / -together).
   * "url-segment" — swap first URL segment ([locale]) + router.push
   *                 (static-export apps: learn-sciences).
   */
  variant: "cookie" | "url-segment";
}

export function LanguageSwitcher({ variant }: LanguageSwitcherProps) {
  if (variant === "url-segment") {
    return <UrlSegmentLanguageSwitcher />;
  }
  return <CookieLanguageSwitcher />;
}

/* -------------------------------------------------------------------------- */
/* cookie variant                                                             */
/* -------------------------------------------------------------------------- */

function CookieLanguageSwitcher() {
  const t = useTranslations("shared.LanguageSwitcher");
  // pendingLocale holds the locale the user just picked; the actual cookie
  // write + reload happens in useEffect so we honor SSR-safety (no document
  // access during render). This matches the byte-identical original impl
  // shared by 4 cookie-based apps.
  const [pendingLocale, setPendingLocale] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingLocale) return;
    document.cookie = `locale=${pendingLocale}; path=/; max-age=31536000; SameSite=Lax${
      window.location.protocol === "https:" ? "; Secure" : ""
    }`;
    window.location.reload();
  }, [pendingLocale]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={navbarIconButtonClassName}
          aria-label={t("switchLanguage")}
        >
          <Languages size={20} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {SUPPORTED_LOCALES.map((code) => (
          <DropdownMenuItem key={code} onClick={() => setPendingLocale(code)}>
            {LOCALE_LABELS[code]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* -------------------------------------------------------------------------- */
/* url-segment variant                                                        */
/* -------------------------------------------------------------------------- */

function UrlSegmentLanguageSwitcher() {
  const t = useTranslations("shared.LanguageSwitcher");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname() ?? "/";

  function switchTo(next: (typeof SUPPORTED_LOCALES)[number]) {
    if (next === locale) return;
    // pathname形如 "/zh-CN/zikong/01" → ["", "zh-CN", "zikong", "01"].
    // Replace the [locale] segment (segments[1]) and router.push the result.
    const segments = pathname.split("/");
    if (segments.length > 1 && isSupportedLocale(segments[1])) {
      segments[1] = next;
      router.push(segments.join("/") || `/${next}`);
    } else {
      router.push(`/${next}`);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={navbarIconButtonClassName}
          aria-label={t("switchLanguage")}
        >
          <Languages size={20} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {SUPPORTED_LOCALES.map((code) => (
          <DropdownMenuItem
            key={code}
            lang={code}
            data-active={code === locale}
            onClick={() => switchTo(code)}
          >
            {LOCALE_LABELS[code]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
