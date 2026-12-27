import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import type { DictionarySearchParams } from "@/features/dictionary/types";
import { learnLayoutRoute } from "@/routes/_learn";

const DictionaryClient = lazyRouteComponent(
  () => import("@/features/dictionary/components/dictionary-client"),
  "DictionaryClient"
);

/** TanStack JSON-parses numeric-looking values, so normalize strings/numbers. */
function readString(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

function parseSearch(search: Record<string, unknown>): DictionarySearchParams {
  return {
    q: readString(search.q),
    ql: readString(search.ql),
    dl: readString(search.dl),
    mode: search.mode === "reading" ? "reading" : undefined,
  };
}

export const dictionaryRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "dictionary",
  validateSearch: parseSearch,
  component: DictionaryPage,
  head: () => ({
    meta: [{ title: "Dictionary | Learn Languages" }],
  }),
});

function DictionaryPage() {
  const searchParams = dictionaryRoute.useSearch();
  return <DictionaryClient searchParams={searchParams} />;
}
