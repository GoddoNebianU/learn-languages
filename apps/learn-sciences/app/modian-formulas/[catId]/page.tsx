import { FORMULA_VIEWS, getFormulaView } from "@/data/formula-registry";
import { MODIAN_CATEGORIES } from "@/data/content";
import { FormulaClient } from "@/page-clients/FormulaClient";
import { notFound } from "next/navigation";

/**
 * 模电公式手册的分类锚点路由（如 /modian-formulas/device）。
 *
 * Server Component 枚举 categories.json 里所有分类 id 作为静态参数。
 */
export function generateStaticParams() {
  return MODIAN_CATEGORIES.map((c) => ({ catId: c.id }));
}

export default function ModianFormulasCatPage({
  params,
}: {
  params: Promise<{ catId: string }>;
}) {
  void params;
  const view = getFormulaView("modian-formulas");
  if (!view) notFound();
  return <FormulaClient view={view} allViews={FORMULA_VIEWS} />;
}
