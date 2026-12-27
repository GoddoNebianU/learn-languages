/**
 * /grammar/$language/$chapter —— 单章语法页。
 *
 * 章节查找、prev/next 兄弟解析在 loader 完成；未知语言 / 章节抛 notFound。
 */
import { createRoute, lazyRouteComponent, notFound } from "@tanstack/react-router";

import { manifest, getUyghurPage } from "@/lib/grammar/grammar-data";
import { learnLayoutRoute } from "@/routes/_learn";

const GrammarChapterView = lazyRouteComponent(
  () => import("@/grammar/grammar-chapter-view"),
  "GrammarChapterView"
);

export const grammarChapterRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "grammar/$language/$chapter",
  loader: async ({ params }) => {
    if (params.language !== "uyghur") throw notFound();

    const all = [...manifest.outlines, ...manifest.tables];
    const idx = all.findIndex((entry) => entry.id === params.chapter);
    const page = await getUyghurPage(params.chapter);
    const entry = idx === -1 ? undefined : all[idx];

    if (!entry || !page) throw notFound();

    return {
      page,
      prevEntry: idx > 0 ? all[idx - 1] : undefined,
      nextEntry: idx < all.length - 1 ? all[idx + 1] : undefined,
    };
  },
  component: GrammarChapterPage,
});

function GrammarChapterPage() {
  const { language } = grammarChapterRoute.useParams();
  const { page, prevEntry, nextEntry } = grammarChapterRoute.useLoaderData();

  return (
    <GrammarChapterView
      language={language}
      page={page}
      prevEntry={prevEntry}
      nextEntry={nextEntry}
    />
  );
}
