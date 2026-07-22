/**
 * A single step in an inflection chain.
 *
 * - `term`: the word form at this step (lemma, intermediate, or user input)
 * - `note`: optional description of what changed from the previous step
 *   (e.g. "加 -ful，形容词")
 */
export type InflectionChainItem = {
  term: string;
  note?: string;
};

/**
 * Structured inflection note — the LLM produces this directly so the display
 * layer never has to parse a flat string. Each `chain` entry maps to its own
 * isolated HTML element, preventing RTL reordering of the word-arrow-word
 * sequence for Arabic-script languages (Uyghur, Arabic, …).
 *
 * Example for input "shamefully":
 *   {
 *     leadIn: "由原形 shame 经派生",
 *     chain: [
 *       { term: "shame" },
 *       { term: "shameful", note: "加 -ful，形容词" },
 *       { term: "shamefully", note: "加 -ly，副词" },
 *     ],
 *   }
 */
export type InflectionNoteData = {
  leadIn: string;
  chain: InflectionChainItem[];
};

export type TSharedEntry = {
  definition: string;
  example: string;
  exampleTranslation?: string;
  partOfSpeech?: string;
  ipa?: string;
};

export type TSharedItem = {
  id?: number;
  standardForm: string;
  entries: TSharedEntry[];
  inflectionNote?: InflectionNoteData;
};
