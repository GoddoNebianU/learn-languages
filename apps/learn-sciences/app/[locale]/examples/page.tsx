import { setRequestLocale } from "next-intl/server";
import { FIELDS_CATEGORIES, FIELDS_EXAMPLES, FIELDS_FORMULAS } from "@/data/content";
import { ExamplesClient } from "@/page-clients/ExamplesClient";

/**
 * 电磁场例题页（期末考点全覆盖）。路由：/{locale}/examples
 *
 * Server Component：把 FIELDS_CATEGORIES/EXAMPLES/FORMULAS 传给 ExamplesClient。
 */
export default async function ExamplesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <ExamplesClient
      categories={FIELDS_CATEGORIES}
      examples={FIELDS_EXAMPLES}
      formulas={FIELDS_FORMULAS}
    />
  );
}
