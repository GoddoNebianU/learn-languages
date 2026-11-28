/**
 * Locale-aware date formatting shared by profile, courses, and settings.
 */
export function formatDate(date: Date | string | number, locale?: string): string {
  const value = typeof date === "object" ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return "—";
  if (locale) return value.toLocaleDateString(locale);
  return value.toLocaleDateString();
}
