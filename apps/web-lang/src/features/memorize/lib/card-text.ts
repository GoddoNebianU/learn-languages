/**
 * Card front/back text helpers shared by single-card and word-wall views.
 *
 * - forward: front = word, back = meanings/examples
 * - reversed: front = joined definitions, back = word
 */
import type { Card } from "@/features/cards/types";

/** Join every definition (with POS prefix) into one speakable string. */
function joinDefinitions(card: Card): string {
  return card.meanings
    .map((meaning) =>
      meaning.partOfSpeech ? `${meaning.partOfSpeech}: ${meaning.definition}` : meaning.definition
    )
    .join("; ");
}

export function getFrontText(card: Card, isReversed: boolean): string {
  if (isReversed) return joinDefinitions(card);
  return card.word;
}

/**
 * Keyboard "read the back" text: forward reads all definitions (no examples),
 * reversed reads the word.
 */
export function getBackSpeakText(card: Card, isReversed: boolean): string {
  if (isReversed) return card.word;
  return joinDefinitions(card);
}

/** Text used by the answer-side TTS button (examples joined, or the word). */
export function getBackText(card: Card, isReversed: boolean): string {
  if (isReversed) return card.word;
  return card.meanings
    .flatMap((meaning) => meaning.examples.map((example) => example.example))
    .filter(Boolean)
    .join(" ");
}
