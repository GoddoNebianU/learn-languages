import { createContext, useContext, type ReactNode } from "react";
import { writeLocaleCookie } from "./cookie";
import { DEFAULT_LOCALE, type Locale } from "./locales";

export type Messages = Record<string, unknown>;
export type MessageCatalog = Record<Locale, Messages>;

function isMessageObject(value: unknown): value is Messages {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mergeMessages(base: Messages, override: Messages): Messages {
  const merged: Messages = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const existing = merged[key];
    merged[key] =
      isMessageObject(existing) && isMessageObject(value)
        ? mergeMessages(existing, value)
        : value;
  }
  return merged;
}

/**
 * Deep-merges two catalogs per locale. Nested objects are merged recursively;
 * scalar values from `override` win. Missing keys stay from `base`.
 */
export function mergeCatalogs(
  base: MessageCatalog,
  override: MessageCatalog,
): MessageCatalog {
  return {
    "en-US": mergeMessages(base["en-US"], override["en-US"]),
    "zh-CN": mergeMessages(base["zh-CN"], override["zh-CN"]),
  };
}

export interface I18n {
  language: Locale;
  resolvedLanguage: Locale;
  t(key: string, values?: Record<string, unknown>): string;
  changeLanguage(locale: Locale): void;
}

function lookup(source: Messages, key: string): unknown {
  let current: unknown = source;
  for (const part of key.split(".")) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function interpolate(
  template: string,
  values?: Record<string, unknown>,
): string {
  if (!values) return template;
  return template.replace(/\{\{?\s*(\w+)\s*\}?\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name)
      ? String(values[name])
      : match,
  );
}

export function createI18n(locale: Locale, catalogs: MessageCatalog): I18n {
  const t = (key: string, values?: Record<string, unknown>): string => {
    const raw =
      lookup(catalogs[locale], key) ?? lookup(catalogs[DEFAULT_LOCALE], key);
    return typeof raw === "string" ? interpolate(raw, values) : key;
  };

  return {
    language: locale,
    resolvedLanguage: locale,
    t,
    changeLanguage(next: Locale): void {
      writeLocaleCookie(next);
      if (typeof window !== "undefined") window.location.reload();
    },
  };
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({
  i18n,
  children,
}: {
  i18n: I18n;
  children: ReactNode;
}) {
  return <I18nContext.Provider value={i18n}>{children}</I18nContext.Provider>;
}

export function useTranslation(): { t: I18n["t"]; i18n: I18n } {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error("I18nProvider is missing");
  return { t: i18n.t, i18n };
}
