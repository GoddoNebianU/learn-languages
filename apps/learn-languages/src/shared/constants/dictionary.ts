import { LOCALE_COOKIE } from "@lernu/infra-tooling/locale-constants";
import { DEFAULT_LOCALE } from "@/config/i18n";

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

/**
 * 未设置偏好时的兜底释义语言。中文界面 → 中文释义，其他 → 英文。
 * 与 `src/proxy.ts` 的 detectLocale 语义一致：界面语言是用户母语的最强信号。
 */
export function defaultDefLangForLocale(locale: string): string {
  return locale === "zh-CN" ? "chinese" : "english";
}

function readLocaleCookie(): string {
  if (typeof document === "undefined") return DEFAULT_LOCALE;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : DEFAULT_LOCALE;
}

export function getDictDefLang(): string {
  if (typeof window === "undefined") return "english";
  return localStorage.getItem(STORAGE_KEY) || defaultDefLangForLocale(readLocaleCookie());
}

export function setDictDefLang(lang: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, lang);
}
