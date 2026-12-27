import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { cardPageSchema, type Card } from "@/features/cards/types";

const BATCH_SIZE = 200;

/** Load every card of a deck (the action truncates each page at 200). */
export async function loadAllCards(
  deckId: number,
  includeHidden: boolean,
  onProgress?: (loaded: number, total: number) => void,
  signal?: AbortSignal
): Promise<Card[] | null> {
  let offset = 0;
  const allCards: Card[] = [];

  let total = 0;
  while (true) {
    signal?.throwIfAborted();
    const result = await callAction<unknown>("getCardsByDeckId", {
      deckId,
      limit: BATCH_SIZE,
      offset,
      includeHidden,
    });
    const batch = parseActionData(cardPageSchema, result);
    if (!result.success || !batch) return null;
    if (batch.total !== undefined) total = batch.total;
    allCards.push(...batch.cards);
    signal?.throwIfAborted();
    onProgress?.(allCards.length, total);
    if (batch.cards.length < BATCH_SIZE || allCards.length >= total) break;
    offset += BATCH_SIZE;
  }

  return allCards;
}
