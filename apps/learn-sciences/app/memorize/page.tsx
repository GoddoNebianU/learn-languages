import { FORMULA_VIEWS } from "@/data/formula-registry";
import { MemorizeClient } from "@/page-clients/MemorizeClient";

/**
 * 公式背记（闪卡）页。
 *
 * Server Component：把 FORMULA_VIEWS 传给 MemorizeClient（client）。
 */
export default function MemorizePage() {
  return <MemorizeClient formulaViews={FORMULA_VIEWS} />;
}
