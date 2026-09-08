/* ==========================================================================
 * i18n.ts — 语言配置（locale 列表 / 默认值 / 标签 / 守卫 / 路径前缀工具）
 *
 * 纯数据 + 纯函数，client/server 两端都可 import（无 fs / 无 next/* 依赖）。
 * `output: "export"` 下 locale 只来自 URL `[locale]` 段（generateStaticParams
 * 枚举的 8 个），不读 cookie（无 edge runtime）。
 * ========================================================================== */

export const SUPPORTED_LOCALES = [
  "zh-CN",
  "en-US",
  "ug-CN",
  "eo",
  "fr-FR",
  "es-ES",
  "it-IT",
  "de-DE",
] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** 默认 locale（中文）——现有应用以中文为先，迁移破坏面最小。 */
export const DEFAULT_LOCALE: Locale = "zh-CN";

/** 值是否为受支持的 locale（窄化守卫）。 */
export function isLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * 给根相对路径加 `/{locale}` 前缀。
 * 例：withLocale("zh-CN", "/zikong/01") → "/zh-CN/zikong/01"。
 * locale 非法时回退 DEFAULT_LOCALE，避免渲染期抛错。
 */
export function withLocale(locale: string, path: string): string {
  const loc = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const p = path.startsWith("/") ? path : `/${path}`;
  return `/${loc}${p}`;
}
