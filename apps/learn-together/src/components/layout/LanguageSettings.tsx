"use client";

import { LanguageSwitcher } from "@lernu/shared-business/language-switcher";

/**
 * 薄包装，使本 app 里已有的 `import { LanguageSettings } from "./LanguageSettings"`
 * 调用点保持不变。所有真实逻辑在共享的 `LanguageSwitcher` 里（cookie 变体 ——
 * learn-together 是 cookie-based）。
 */
export function LanguageSettings() {
  return <LanguageSwitcher variant="cookie" />;
}
