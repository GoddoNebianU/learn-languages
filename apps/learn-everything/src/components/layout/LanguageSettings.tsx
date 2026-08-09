"use client";

import { LanguageSwitcher } from "@lernu/shared-business/language-switcher";

/**
 * 薄封装，使本应用中现有的 `import { LanguageSettings } from "./LanguageSettings"`
 * 引用点继续正常工作。全部真实逻辑位于共享的
 * `LanguageSwitcher`（cookie 变体——learn-everything 基于 cookie）。
 */
export function LanguageSettings() {
  return <LanguageSwitcher variant="cookie" />;
}
