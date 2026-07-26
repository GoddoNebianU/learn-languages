import { FORMULA_VIEWS, getFormulaView } from "@/data/formula-registry";
import { FIELDS_CATEGORIES } from "@/data/content";
import { FormulaClient } from "@/page-clients/FormulaClient";
import { notFound } from "next/navigation";

/**
 * 电磁场公式手册的分类锚点路由（如 /fields/static-e）。
 *
 * catId 在公式页里仅用于：进入后自动滚动到该分类 + 高亮。数据集不变。
 * Server Component 枚举 categories.json 里所有分类 id 作为静态参数。
 */
export function generateStaticParams() {
  return FIELDS_CATEGORIES.map((c) => ({ catId: c.id }));
}

export default function FieldsCatPage({
  params,
}: {
  params: Promise<{ catId: string }>;
}) {
  // FormulaClient 用 useParams 取 catId，无需 server 端 await params
  // 但 await 一下让 Next 确认路由参数稳定（且 future-proof 兼容）
  void params;
  const view = getFormulaView("fields");
  if (!view) notFound();
  return <FormulaClient view={view} allViews={FORMULA_VIEWS} />;
}
