import { Navigate, createRoute } from "@tanstack/react-router";

import { learnLayoutRoute } from "@/routes/_learn";
import { DeckDetailPage } from "@/features/decks/components/deck-detail-page";

export const deckDetailRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "decks/$deckId",
  component: DeckDetailRoute,
});

function DeckDetailRoute() {
  const { deckId } = deckDetailRoute.useParams();
  const numericDeckId = Number(deckId);

  if (!Number.isInteger(numericDeckId) || numericDeckId <= 0) {
    return <Navigate to="/decks" replace />;
  }

  return <DeckDetailPage deckId={numericDeckId} />;
}
