// @public
/**
 * learn-ai 审计日志实际记录的 action 标识符（`ai_activity_log.action` 列的值域，
 * 也是 daily 限流的计数口径——须与 rate-limit-service 的 AI_ACTIONS 保持一致）。
 *
 * learn-languages 拥有自己更全的 activity 词汇表（auth/deck/course/...）；本服务
 * 只记录下方 6 个 AI 操作，因此自持这份最小词汇表，不 import 对方的。
 */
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
