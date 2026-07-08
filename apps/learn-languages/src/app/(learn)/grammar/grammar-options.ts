/** Supported grammar languages and their display options. */

export type GrammarLanguage = "uyghur" | "english" | "japanese" | "esperanto";

export const grammarOptions: {
  value: GrammarLanguage;
  label: string;
  color: string;
  available: boolean;
}[] = [
  { value: "uyghur", label: "ئۇيغۇر", color: "#3c988d", available: true },
  { value: "english", label: "ABC", color: "#578aad", available: false },
  { value: "japanese", label: "あいうえお", color: "#a56068", available: false },
  { value: "esperanto", label: "ABCĜĤ", color: "#dd7486", available: false },
];
