import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { cardListSchema, type Card } from "@/features/cards/types";

const BATCH_SIZE = 200;

/** Load every card of a deck (the action truncates each page at 200). */
export async function loadAllCards(deckId: number, includeHidden: boolean): Promise<Card[] | null> {
  let offset = 0;
  const allCards: Card[] = [];

  while (true) {
    const result = await callAction<unknown>("getCardsByDeckId", {
      deckId,
      limit: BATCH_SIZE,
      offset,
      includeHidden,
    });
    const batch = parseActionData(cardListSchema, result);
    if (!result.success || !batch) return null;
    allCards.push(...batch);
    if (batch.length < BATCH_SIZE) break;
    offset += BATCH_SIZE;
  }

  return allCards;
}
