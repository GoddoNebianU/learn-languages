import { SYLLABUS } from "@/data/syllabus";
import { FORMULA_VIEWS } from "@/data/formula-registry";
import { HomeClient } from "@/page-clients/HomeClient";

/**
 * 主页（功能入口枢纽）。
 *
 * Server Component：构建期一次性取 SYLLABUS + FORMULA_VIEWS，序列化进 RSC
 * payload 传给 HomeClient（client）。原 HashRouter 的 HomePage 迁移至此。
 */
export default function HomePage() {
  return <HomeClient syllabus={SYLLABUS} formulaViews={FORMULA_VIEWS} />;
}
