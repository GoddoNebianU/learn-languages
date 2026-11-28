export const SUPPORTED_LOCALES = ["en-US", "zh-CN"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en-US";
export const LOCALE_COOKIE = "locale";

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE;
  const base = value.toLowerCase().split("-")[0];
  return (
    SUPPORTED_LOCALES.find(
      (locale) => locale.toLowerCase().split("-")[0] === base,
    ) ?? DEFAULT_LOCALE
  );
}

export function detectLocale(
  acceptLanguage: string | null,
  cookie: string | null,
): Locale {
  if (cookie) return normalizeLocale(cookie);
  if (!acceptLanguage) return DEFAULT_LOCALE;
  return normalizeLocale(acceptLanguage.split(",")[0]?.trim());
}
