export type AiActivityAction =
  | "translator.translate"
  | "dictionary.lookup"
  | "tts.synthesize"
  | "translator.gen_ipa"
  | "translator.gen_language"
  | "explain.text";

export const ACTIVITY_ACTIONS = {
  DICTIONARY: {
    LOOKUP: "dictionary.lookup",
  },
  EXPLAIN: {
    TEXT: "explain.text",
  },
  TRANSLATOR: {
    TRANSLATE: "translator.translate",
    GEN_IPA: "translator.gen_ipa",
    GEN_LANGUAGE: "translator.gen_language",
  },
  TTS: {
    SYNTHESIZE: "tts.synthesize",
  },
} as const satisfies Record<string, Record<string, AiActivityAction>>;
