"use client";

import { LanguageSwitcher } from "@lernu/shared-business/language-switcher";

/**
 * 薄封装，使本 app 内现有的 `import { LanguageSettings } from "./LanguageSettings"`
 * 导入点保持不变。所有真实逻辑都在共享的
 * `LanguageSwitcher` 中（url-segment 变体 —— learn-sciences 因静态导出约束，
 * 使用 URL `[locale]` 段路由）。
 */
export function LanguageSettings() {
  return <LanguageSwitcher variant="url-segment" />;
}
