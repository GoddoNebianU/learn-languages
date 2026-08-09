/**
 * 共享的日期格式化工具。
 *
 * 消除散落在各组件中 8+ 处 locale 处理不一致的 `new Date(x).toLocaleDateString()`。
 */

/** 把日期格式化为本地化的日期字符串。 */
export function formatDate(date: Date | string | number, locale?: string): string {
  const d = typeof date === "object" ? date : new Date(date);
  if (locale) return d.toLocaleDateString(locale);
  return d.toLocaleDateString();
}

/** 格式化日期（含时间）。 */
export function formatDateTime(date: Date | string | number, locale?: string): string {
  const d = typeof date === "object" ? date : new Date(date);
  if (locale) return d.toLocaleString(locale);
  return d.toLocaleString();
}
