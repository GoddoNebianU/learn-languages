export const SUPPORTED_LOCALES = ["en-US", "zh-CN"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en-US";

export const LOCALE_LABELS: Record<Locale, string> = {
  "en-US": "English",
  "zh-CN": "简体中文",
};

export function isLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE;
  if (isLocale(value)) return value;
  const base = value.toLowerCase().split("-")[0];
  return (
    SUPPORTED_LOCALES.find(
      (locale) => locale.toLowerCase().split("-")[0] === base,
    ) ?? DEFAULT_LOCALE
  );
}
