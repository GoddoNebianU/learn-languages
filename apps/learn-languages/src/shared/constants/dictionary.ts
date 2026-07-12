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

export function getDictDefLang(): string {
  if (typeof window === "undefined") return "english";
  return localStorage.getItem(STORAGE_KEY) || "english";
}

export function setDictDefLang(lang: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, lang);
}
