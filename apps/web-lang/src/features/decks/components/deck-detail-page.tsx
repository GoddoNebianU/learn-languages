import { Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { t } from "@/lib/i18n";

import { Spinner } from "@/ui/spinner";

import { callAction } from "@/lib/api";

import { useSession } from "@/lib/queries";
import { deckSchema } from "@/features/decks/types";
import { DeckDetailClient } from "@/features/decks/components/deck-detail-client";

interface DeckDetailPageProps {
  deckId: number;
}

export function DeckDetailPage({ deckId }: DeckDetailPageProps) {
  const session = useSession();
  const { data: deck, isError } = useQuery({
    queryKey: ["deck", deckId, session.user?.id],
    staleTime: 0,
    queryFn: async () => deckSchema.parse((await callAction("getDeckById", { deckId })).data),
  });
  if (isError) return <Navigate to="/decks" replace />;
  if (!deck) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={24} aria-label={t("common.loading")} />
      </div>
    );
  }

  const isOwner = session.user?.id === deck.userId;
  return <DeckDetailClient deck={deck} isReadOnly={!isOwner} />;
}
