import { useEffect, useState } from "react";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { errorMessage } from "@/lib/errors";
import { cardHashSchema, cardListSchema, type Card } from "@/features/cards/types";
import { useCardCache } from "@/features/cards/stores/card-cache";

const BATCH_SIZE = 200;

/**
 * Batched card loader with a hash-based cache (stale-while-revalidate).
 */
export function useBatchedCards(deckId: number | null, includeHidden = false) {
  const [cards, setCards] = useState<Card[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cacheGet = useCardCache((state) => state.get);
  const cacheSet = useCardCache((state) => state.set);

  useEffect(() => {
    if (deckId === null) {
      setCards([]);
      setTotal(0);
      setLoaded(0);
      setIsLoading(false);
      return;
    }

    const id = deckId;
    let ignore = false;

    async function loadAll() {
      const cached = cacheGet(id, includeHidden);
      if (cached) {
        setCards(cached.cards);
        setLoaded(cached.cards.length);
        setTotal(cached.cards.length);
      } else {
        setCards([]);
        setLoaded(0);
      }

      setIsLoading(true);
      setError(null);

      try {
        const hashResult = await callAction<unknown>("getCardHash", { deckId: id, includeHidden });
        const hash = parseActionData(cardHashSchema, hashResult);
        if (ignore) return;
        if (!hashResult.success || !hash) {
          setError(hashResult.message);
          setIsLoading(false);
          return;
        }

        const serverHash = `${hash.total}:${hash.lastModified}`;
        if (cached && cached.hash === serverHash) {
          setTotal(hash.total);
          setIsLoading(false);
          return;
        }

        setTotal(hash.total);
        if (!cached) {
          setCards([]);
          setLoaded(0);
        }

        let offset = 0;
        const allCards: Card[] = [];
        while (true) {
          const result = await callAction<unknown>("getCardsByDeckId", {
            deckId: id,
            limit: BATCH_SIZE,
            offset,
            includeHidden,
          });
          if (ignore) return;
          const batch = parseActionData(cardListSchema, result);
          if (!result.success || !batch) {
            setError(result.message);
            setIsLoading(false);
            return;
          }
          allCards.push(...batch);
          setCards([...allCards]);
          setLoaded(allCards.length);
          if (batch.length < BATCH_SIZE) break;
          offset += BATCH_SIZE;
        }

        cacheSet(id, includeHidden, serverHash, allCards);
        if (!ignore) setIsLoading(false);
      } catch (caught) {
        if (!ignore) {
          setError(errorMessage(caught, "Failed to load cards"));
          setIsLoading(false);
        }
      }
    }

    void loadAll();
    return () => {
      ignore = true;
    };
  }, [deckId, includeHidden, cacheGet, cacheSet]);

  const progress = total > 0 ? Math.round((loaded / total) * 100) : 0;

  return { cards, total, loaded, isLoading, error, progress };
}
