import { createRoute } from "@tanstack/react-router";

import { TranslatorClient } from "@/features/translator/components/translator-client";
import { learnLayoutRoute } from "@/routes/_learn";

export const translatorRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "translator",
  component: TranslatorPage,
  head: () => ({
    meta: [{ title: "Translator | Learn Languages" }],
  }),
});

function TranslatorPage() {
  return <TranslatorClient />;
}
