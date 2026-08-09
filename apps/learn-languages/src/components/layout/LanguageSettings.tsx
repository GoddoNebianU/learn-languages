"use client";

import { LanguageSwitcher } from "@lernu/shared-business/language-switcher";

/**
 * 薄包装，让本 app 中已有的 `import { LanguageSettings } from "./LanguageSettings"`
 * 调用点保持不变。所有真实逻辑都在共享的 `LanguageSwitcher` 中
 * （cookie 变体 —— learn-languages 基于 cookie）。
 */
export function LanguageSettings() {
  return <LanguageSwitcher variant="cookie" />;
}
