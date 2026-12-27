import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { useSession } from "@/lib/queries";
import { learnLayoutRoute } from "@/routes/_learn";

const DecksClient = lazyRouteComponent(
  () => import("@/features/decks/components/decks-client"),
  "DecksClient"
);

export const decksRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "decks",
  component: DecksPage,
});

function DecksPage() {
  const session = useSession();
  return <DecksClient userId={session.user?.id ?? null} />;
}
