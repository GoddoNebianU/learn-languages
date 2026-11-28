import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Spinner } from "@goddonebianu/design-system/spinner";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { useSession } from "@/lib/queries";
import { deckSchema, type Deck } from "@/features/decks/types";
import { DeckDetailClient } from "@/features/decks/components/deck-detail-client";

interface DeckDetailPageProps {
  deckId: number;
}

export function DeckDetailPage({ deckId }: DeckDetailPageProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const session = useSession();
  const [deck, setDeck] = useState<Deck | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await callAction<unknown>("getDeckById", { deckId });
        const data = parseActionData(deckSchema, result);
        if (cancelled) return;
        if (!result.success || !data) {
          navigate({ to: "/decks", replace: true });
          return;
        }
        setDeck(data);
      } catch {
        if (!cancelled) navigate({ to: "/decks", replace: true });
        return;
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [deckId, navigate]);

  if (loading || !deck) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={24} aria-label={t("common.loading")} />
      </div>
    );
  }

  const isOwner = session.user?.id === deck.userId;
  return <DeckDetailClient deck={deck} isReadOnly={!isOwner} />;
}
