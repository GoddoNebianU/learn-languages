/**
 * 服务端最小 preferences：仅保留 AI 服务需要的 TTS 常量。
 * （learn-languages 的完整版本含 window/localStorage 客户端逻辑，服务端不可用。）
 */

export type TtsVoice = "male" | "female";
export const DEFAULT_TTS_VOICE: TtsVoice = "female";
