import {
  AI_ACTIVITY_ACTIONS,
  type AiActivityAction,
} from "@/lib/activity-actions";

export type { AiActivityAction };

export const ACTIVITY_ACTIONS = {
  DICTIONARY: {
    LOOKUP: AI_ACTIVITY_ACTIONS.DICTIONARY_LOOKUP,
  },
  EXPLAIN: {
    TEXT: AI_ACTIVITY_ACTIONS.EXPLAIN_TEXT,
  },
  TRANSLATOR: {
    TRANSLATE: AI_ACTIVITY_ACTIONS.TRANSLATE,
    GEN_IPA: AI_ACTIVITY_ACTIONS.GEN_IPA,
    GEN_LANGUAGE: AI_ACTIVITY_ACTIONS.GEN_LANGUAGE,
  },
  TTS: {
    SYNTHESIZE: AI_ACTIVITY_ACTIONS.TTS_SYNTHESIZE,
  },
} as const satisfies Record<string, Record<string, AiActivityAction>>;
