/**
 * Shared date formatting utility.
 *
 * Eliminates 8+ instances of `new Date(x).toLocaleDateString()`
 * scattered across components with inconsistent locale handling.
 */

/** Format a date as a localized date string. */
export function formatDate(
  date: Date | string | number,
  locale?: string,
): string {
  const d = typeof date === "object" ? date : new Date(date);
  if (locale) return d.toLocaleDateString(locale);
  return d.toLocaleDateString();
}

/** Format a date with time. */
export function formatDateTime(
  date: Date | string | number,
  locale?: string,
): string {
  const d = typeof date === "object" ? date : new Date(date);
  if (locale) return d.toLocaleString(locale);
  return d.toLocaleString();
}
