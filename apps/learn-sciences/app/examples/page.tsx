import { FIELDS_CATEGORIES, FIELDS_EXAMPLES, FIELDS_FORMULAS } from "@/data/content";
import { ExamplesClient } from "@/page-clients/ExamplesClient";

/**
 * 电磁场例题页（期末考点全覆盖）。
 *
 * Server Component：把 FIELDS_CATEGORIES/EXAMPLES/FORMULAS 传给 ExamplesClient。
 */
export default function ExamplesPage() {
  return (
    <ExamplesClient
      categories={FIELDS_CATEGORIES}
      examples={FIELDS_EXAMPLES}
      formulas={FIELDS_FORMULAS}
    />
  );
}
