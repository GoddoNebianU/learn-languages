import { setRequestLocale } from "next-intl/server";
import { getFormulaView } from "@/data/formula-registry";
import { FIELDS_CATEGORIES } from "@/data/content";
import { FormulaClient } from "@/page-clients/FormulaClient";
import { notFound } from "next/navigation";
import { SUPPORTED_LOCALES } from "@/config/i18n";

/**
 * 电磁场公式手册的分类锚点路由（如 /{locale}/fields/static-e）。
 *
 * catId 在公式页里仅用于：进入后自动滚动到该分类 + 高亮。数据集不变。
 * Server Component 枚举 SUPPORTED_LOCALES × FIELDS_CATEGORIES 作为静态参数。
 */
export function generateStaticParams() {
  const out: { locale: string; catId: string }[] = [];
  for (const locale of SUPPORTED_LOCALES) {
    for (const cat of FIELDS_CATEGORIES) {
      out.push({ locale, catId: cat.id });
    }
  }
  return out;
}

export default async function FieldsCatPage({
  params,
}: {
  params: Promise<{ locale: string; catId: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  // FormulaClient 用 useParams 取 catId，无需 server 端 await params
  const view = getFormulaView("fields");
  if (!view) notFound();
  return <FormulaClient view={view} />;
}
