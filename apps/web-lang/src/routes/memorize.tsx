import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import type { MemorizeSearchParams } from "@/features/memorize/types";
import { learnLayoutRoute } from "@/routes/_learn";

const MemorizePage = lazyRouteComponent(
  () => import("@/features/memorize/components/memorize-page"),
  "MemorizePage"
);

function parseSearch(search: Record<string, unknown>): MemorizeSearchParams {
  // Keep the raw shape: TanStack's parser already JSON-parses numeric ids, and
  // re-serializing a normalized string would rewrite the URL to deck_id="1".
  const read = (key: string): string | number | undefined => {
    const value = search[key];
    if (typeof value === "string" && value.length > 0) return value;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    return undefined;
  };

  return {
    deck_id: read("deck_id"),
    course: read("course"),
    chapter: read("chapter"),
    lesson: read("lesson"),
  };
}

export const memorizeRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "memorize",
  validateSearch: parseSearch,
  component: MemorizeRoutePage,
  head: () => ({
    meta: [{ title: "Study Mode | Learn Languages" }],
  }),
});

function MemorizeRoutePage() {
  const searchParams = memorizeRoute.useSearch();
  return <MemorizePage searchParams={searchParams} />;
}
