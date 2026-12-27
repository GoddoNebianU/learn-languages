import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { learnLayoutRoute } from "@/routes/_learn";

export const translatorRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "translator",
  component: lazyRouteComponent(
    () => import("@/features/translator/components/translator-client"),
    "TranslatorClient"
  ),
  head: () => ({
    meta: [{ title: "Translator | Learn Languages" }],
  }),
});
