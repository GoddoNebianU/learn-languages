/**
 * "My decks" loader shared by dictionary / translator save-to-deck flows.
 *
 * A failed call degrades to an empty list — the feature still works, only the
 * save action reports "please create a folder first".
 */
import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { deckListSchema, type Deck } from "@/features/decks/types";

export async function fetchMyDecks(): Promise<Deck[]> {
  try {
    const result = await callAction<unknown>("getMyDecks");
    return parseActionData(deckListSchema, result) ?? [];
  } catch {
    return [];
  }
}
