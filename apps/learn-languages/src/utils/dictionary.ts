import type { CardType } from "@/modules/card/card-action-dto";
import type { TSharedItem } from "@/shared/types/dictionary-type";

/**
 * Convert a dictionary-lookup result into the card-creation payload fields
 * (cardType + ipa + meanings). Shared by every surface that saves a looked-up
 * word as a card — NormalMode, ReadingMode — so the card-type heuristics and
 * meaning-mapping stay in one place.
 *
 * `deckId`, `word`, and `queryLang` are call-site specific and not included.
 */
export function buildCardPayloadFromLookup(data: TSharedItem): {
  cardType: CardType;
  ipa: string | null;
  meanings: Array<{
    partOfSpeech: string | null;
    definition: string;
    examples: Array<{ example: string; translation: string | null }>;
  }>;
} {
  const hasIpa = data.entries.some((e) => e.ipa);
  const hasSpaces = data.standardForm.includes(" ");

  let cardType: CardType = "WORD";
  if (!hasIpa) {
    cardType = "SENTENCE";
  } else if (hasSpaces) {
    cardType = "PHRASE";
  }

  const ipa = data.entries.find((e) => e.ipa)?.ipa ?? null;
  const meanings = data.entries.map((e) => ({
    partOfSpeech: e.partOfSpeech ?? null,
    definition: e.definition,
    examples: e.example
      ? [{ example: e.example, translation: e.exampleTranslation ?? null }]
      : [],
  }));

  return { cardType, ipa, meanings };
}

/**
 * Build the `/dictionary?q=&ql=&dl=` search URL used to navigate from any
 * dictionary surface (NormalMode word-click, ReadingMode word-click,
 * DictionaryModal "open in dictionary" link) to the main dictionary page.
 */
export function buildDictionaryUrl(
  word: string,
  queryLang: string,
  definitionLang: string,
): string {
  const params = new URLSearchParams({
    q: word,
    ql: queryLang,
    dl: definitionLang,
  });
  return `/dictionary?${params.toString()}`;
}
