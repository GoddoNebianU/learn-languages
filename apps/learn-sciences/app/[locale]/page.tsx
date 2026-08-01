import { setRequestLocale } from "next-intl/server";
import { SYLLABUS } from "@/data/syllabus";
import { FORMULA_VIEWS } from "@/data/formula-registry";
import { HomeClient } from "@/page-clients/HomeClient";

/**
 * 主页（功能入口枢纽）。路由：/{locale}/
 *
 * Server Component：构建期一次性取 SYLLABUS + FORMULA_VIEWS，序列化进 RSC
 * payload 传给 HomeClient（client）。
 */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <HomeClient syllabus={SYLLABUS} formulaViews={FORMULA_VIEWS} />;
}
