import { FORMULA_VIEWS, getFormulaView } from "@/data/formula-registry";
import { FormulaClient } from "@/page-clients/FormulaClient";
import { notFound } from "next/navigation";

/**
 * 自动控制原理公式手册首页（无 catId）。
 *
 * Server Component：解析 routeName='zikong-formulas' 对应的视图数据，
 * 传给 FormulaClient。
 */
export default function ZikongFormulasPage() {
  const view = getFormulaView("zikong-formulas");
  if (!view) notFound();
  return <FormulaClient view={view} allViews={FORMULA_VIEWS} />;
}
