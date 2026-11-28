/**
 * 6 个 AI 活动动作字符串的单一来源；审计日志、限流与统计共用。
 * 格式 `<namespace>.<verb>`，与 `language_activity` 记录保持一致。
 */
export const AI_ACTIVITY_ACTIONS = {
  TRANSLATE: "translator.translate",
  DICTIONARY_LOOKUP: "dictionary.lookup",
  TTS_SYNTHESIZE: "tts.synthesize",
  GEN_IPA: "translator.gen_ipa",
  GEN_LANGUAGE: "translator.gen_language",
  EXPLAIN_TEXT: "explain.text",
} as const;

export type AiActivityAction =
  (typeof AI_ACTIVITY_ACTIONS)[keyof typeof AI_ACTIVITY_ACTIONS];
