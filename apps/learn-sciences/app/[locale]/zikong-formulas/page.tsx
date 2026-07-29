import { setRequestLocale } from "next-intl/server";
import { getFormulaView } from "@/data/formula-registry";
import { FormulaClient } from "@/page-clients/FormulaClient";
import { notFound } from "next/navigation";

/**
 * 自动控制原理公式手册首页（无 catId）。路由：/{locale}/zikong-formulas
 *
 * Server Component：解析 routeName='zikong-formulas' 对应的视图数据，
 * 传给 FormulaClient。
 */
export default async function ZikongFormulasPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const view = getFormulaView("zikong-formulas");
  if (!view) notFound();
  return <FormulaClient view={view} />;
}
