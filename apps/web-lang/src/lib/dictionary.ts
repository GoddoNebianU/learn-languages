/** 词典默认释义语言偏好（localStorage + locale cookie）。 */
import { readLocaleCookie } from "@lernu/i18n/cookie";
import { DEFAULT_LOCALE } from "@lernu/i18n/locales";

export const DICT_LANGUAGES = [
  { value: "chinese", label: "中文" },
  { value: "english", label: "English" },
  { value: "japanese", label: "日本語" },
  { value: "korean", label: "한국어" },
  { value: "french", label: "Français" },
  { value: "german", label: "Deutsch" },
  { value: "spanish", label: "Español" },
  { value: "russian", label: "Русский" },
  { value: "esperanto", label: "Esperanto" },
];

const STORAGE_KEY = "dict-def-lang";

/** 未设置偏好时的兜底释义语言：中文界面 → 中文，其他 → 英文。 */
function defaultDefLangForLocale(locale: string): string {
  return locale === "zh-CN" ? "chinese" : "english";
}

export function getDictDefLang(): string {
  if (typeof window === "undefined") return "english";
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return saved;
  return defaultDefLangForLocale(readLocaleCookie() ?? DEFAULT_LOCALE);
}

export function setDictDefLang(lang: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, lang);
}
