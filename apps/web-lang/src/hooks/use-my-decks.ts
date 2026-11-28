import { useEffect, useState } from "react";

import type { Deck } from "@/features/decks/types";
import { fetchMyDecks } from "@/lib/decks";

/** Load the signed-in user's decks once per enabled transition. */
export function useMyDecks(enabled: boolean): Deck[] {
  const [decks, setDecks] = useState<Deck[]>([]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    void fetchMyDecks()
      .then((loaded) => {
        if (!cancelled) setDecks(loaded);
      })
      .catch(() => {
        if (!cancelled) setDecks([]);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return decks;
}
