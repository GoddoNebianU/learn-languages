/**
 * Dictionary result → card payload heuristics + dictionary URL builder.
 *
 * Every "save to deck" entry point shares these so the card-type heuristic
 * lives in one place.
 */
import type { CardMeaning, CardType } from "@/features/cards/types";

import type { DictionaryItem } from "@/lib/lang-types";

export interface CardPayloadFromLookup {
  cardType: CardType;
  ipa: string | null;
  meanings: Array<{
    partOfSpeech: string | null;
    definition: string;
    examples: Array<{ example: string; translation: string | null }>;
  }>;
}

export function buildCardPayloadFromLookup(data: DictionaryItem): CardPayloadFromLookup {
  const hasIpa = data.entries.some((entry) => entry.ipa);
  const hasSpaces = data.standardForm.includes(" ");

  let cardType: CardType = "WORD";
  if (!hasIpa) {
    cardType = "SENTENCE";
  } else if (hasSpaces) {
    cardType = "PHRASE";
  }

  const ipa = data.entries.find((entry) => entry.ipa)?.ipa ?? null;
  const meanings: CardMeaning[] = data.entries.map((entry) => ({
    partOfSpeech: entry.partOfSpeech ?? null,
    definition: entry.definition,
    examples: entry.example
      ? [{ example: entry.example, translation: entry.exampleTranslation ?? null }]
      : [],
  }));

  return { cardType, ipa, meanings };
}

/** `/dictionary?q=&ql=&dl=` — used by dictionary panels and in-app word links. */
export function buildDictionaryUrl(
  word: string,
  queryLanguage: string,
  definitionLanguage: string
): string {
  const params = new URLSearchParams({
    q: word,
    ql: queryLanguage,
    dl: definitionLanguage,
  });
  return `/dictionary?${params.toString()}`;
}
