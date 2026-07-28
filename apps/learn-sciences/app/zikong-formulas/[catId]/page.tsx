import { FORMULA_VIEWS, getFormulaView } from "@/data/formula-registry";
import { ZIKONG_CATEGORIES } from "@/data/content";
import { FormulaClient } from "@/page-clients/FormulaClient";
import { notFound } from "next/navigation";

/**
 * 自控公式手册的分类锚点路由（如 /zikong-formulas/root-locus）。
 *
 * Server Component 枚举 categories.json 里所有分类 id 作为静态参数。
 */
export function generateStaticParams() {
  return ZIKONG_CATEGORIES.map((c) => ({ catId: c.id }));
}

export default function ZikongFormulasCatPage({ params }: { params: Promise<{ catId: string }> }) {
  void params;
  const view = getFormulaView("zikong-formulas");
  if (!view) notFound();
  return <FormulaClient view={view} allViews={FORMULA_VIEWS} />;
}
