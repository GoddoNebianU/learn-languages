"use server";

import { callAI } from "@/lib/ai/gateway";
import { isAuthError } from "@/lib/auth-error";
import type { TtsVoice } from "@/shared/constants/preferences";
import { DEFAULT_TTS_VOICE } from "@/shared/constants/preferences";

export interface TtsOutput {
  audio: string;
  contentType: string;
}

/**
 * TTS server action（客户端）。实际合成在 learn-ai 服务执行。
 * @returns null = 未配置或失败; { audio, contentType } = 成功
 */
export async function synthesizeTts(
  text: string,
  voice: TtsVoice = DEFAULT_TTS_VOICE,
  forceRefresh = false
): Promise<TtsOutput | null> {
  try {
    return await callAI<TtsOutput>("tts", { text, voice }, forceRefresh);
  } catch (e) {
    // 重新抛出认证错误，让调用方能显示登录提示，而不是静默返回 null。
    if (isAuthError(e)) throw e;
    return null;
  }
}
