import { setRequestLocale } from "next-intl/server";
import { getFormulaView } from "@/data/formula-registry";
import { ZIKONG_CATEGORIES } from "@/data/content";
import { FormulaClient } from "@/page-clients/FormulaClient";
import { notFound } from "next/navigation";
import { SUPPORTED_LOCALES } from "@/config/i18n";

/**
 * 自控公式手册的分类锚点路由（如 /{locale}/zikong-formulas/root-locus）。
 *
 * Server Component 枚举 SUPPORTED_LOCALES × ZIKONG_CATEGORIES 作为静态参数。
 */
export function generateStaticParams() {
  const out: { locale: string; catId: string }[] = [];
  for (const locale of SUPPORTED_LOCALES) {
    for (const cat of ZIKONG_CATEGORIES) {
      out.push({ locale, catId: cat.id });
    }
  }
  return out;
}

export default async function ZikongFormulasCatPage({
  params,
}: {
  params: Promise<{ locale: string; catId: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const view = getFormulaView("zikong-formulas");
  if (!view) notFound();
  return <FormulaClient view={view} />;
}
