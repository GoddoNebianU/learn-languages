import { SYLLABUS } from "@/data/syllabus";
import { FORMULA_VIEWS } from "@/data/formula-registry";
import { FIELDS_EXAMPLES } from "@/data/content";
import { StatsClient } from "@/page-clients/StatsClient";

/**
 * 复习统计页。
 *
 * Server Component：把 SYLLABUS + FORMULA_VIEWS + FIELDS_EXAMPLES 传给 StatsClient。
 */
export default function StatsPage() {
  return (
    <StatsClient
      syllabus={SYLLABUS}
      formulaViews={FORMULA_VIEWS}
      examples={FIELDS_EXAMPLES}
    />
  );
}
