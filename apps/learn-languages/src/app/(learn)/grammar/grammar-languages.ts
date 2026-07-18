/**
 * Supported grammar languages.
 *
 * The grammar section is a multi-language container (product decision):
 * Uyghur is the first language; the others are placeholders that 404
 * until their content lands. To add a language:
 *   1. Mark `available: true` here
 *   2. Create `src/data/grammar/{slug}/` with manifest + content JSON
 *   3. Add a `get{Lang}AllPages()` + `get{Lang}Manifest()` to
 *      `src/lib/grammar/`
 *   4. Dispatch in `[language]/page.tsx`
 */

export interface GrammarLanguageOption {
  /** URL segment under `/grammar/`. */
  value: string;
  /** Display label (large, top of the tile). */
  label: string;
  /** Accent color (matches the home-page LinkArea tile palette). */
  color: string;
  /** Whether this language has content shipped. */
  available: boolean;
}

export const GRAMMAR_LANGUAGES: GrammarLanguageOption[] = [
  { value: "uyghur", label: "ئۇيغۇر", color: "#3c988d", available: true },
  { value: "english", label: "ABC", color: "#578aad", available: false },
  { value: "japanese", label: "あいうえお", color: "#a56068", available: false },
  { value: "esperanto", label: "ABCĜĤ", color: "#dd7486", available: false },
];
