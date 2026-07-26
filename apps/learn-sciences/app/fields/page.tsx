import { FORMULA_VIEWS, getFormulaView } from "@/data/formula-registry";
import { FormulaClient } from "@/page-clients/FormulaClient";
import { notFound } from "next/navigation";

/**
 * 电磁场公式手册首页（无 catId 时显示分类列表 + 全部公式）。
 *
 * Server Component：解析 routeName='fields' 对应的视图数据，传给 FormulaClient。
 */
export default function FieldsPage() {
  const view = getFormulaView("fields");
  if (!view) notFound();
  return <FormulaClient view={view} allViews={FORMULA_VIEWS} />;
}
