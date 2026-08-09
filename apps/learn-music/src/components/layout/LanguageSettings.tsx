"use client";

import { LanguageSwitcher } from "@lernu/shared-business/language-switcher";

/**
 * 薄封装，使本 app 内现有的 `import { LanguageSettings } from "./LanguageSettings"`
 * 导入点保持不变。所有真实逻辑都在共享的
 * `LanguageSwitcher` 中（cookie 变体 —— learn-music 基于 cookie）。
 */
export function LanguageSettings() {
  return <LanguageSwitcher variant="cookie" />;
}
