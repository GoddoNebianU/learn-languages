import en from "@/locales/en-US.json";
import zh from "@/locales/zh-CN.json";

export const languages = { "en-US": "English", "zh-CN": "简体中文" };
export type Locale = keyof typeof languages;
const cookie =
  typeof document === "undefined"
    ? undefined
    : document.cookie.match(/(?:^|;\s*)locale=([^;]+)/)?.[1];
export const language: Locale = /^zh(-|$)/i.test(cookie ?? globalThis.navigator?.language ?? "")
  ? "zh-CN"
  : "en-US";
const messages: typeof en = language === "zh-CN" ? zh : en;

export function changeLanguage(next: Locale) {
  if (next === language) return;
  document.cookie = `locale=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
  window.location.reload();
}

export function t(key: string, values?: Record<string, unknown>): string {
  let value: unknown = messages;
  for (const part of key.split(".")) {
    if (!value || typeof value !== "object" || !Object.hasOwn(value, part)) return key;
    value = (value as Record<string, unknown>)[part];
  }
  if (typeof value !== "string") return key;
  return values
    ? value.replace(/\{\{?\s*(\w+)\s*\}?\}/g, (match, name: string) =>
        Object.hasOwn(values, name) ? String(values[name]) : match
      )
    : value;
}
