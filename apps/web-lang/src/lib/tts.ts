/**
 * TTS client.
 *
 * The server action returns `TtsOutput | null` (null = AI unavailable). Auth
 * errors are re-thrown so callers can show the login toast.
 */
import { callRawAction } from "@/lib/action-raw";
import { isAuthError } from "@/lib/auth-error";
import type { TtsOutput } from "@/lib/lang-types";
import { DEFAULT_TTS_VOICE, type TtsVoice } from "@/lib/preferences";

export async function synthesizeTts(
  text: string,
  voice: TtsVoice = DEFAULT_TTS_VOICE,
  forceRefresh = false
): Promise<TtsOutput | null> {
  try {
    return await callRawAction<TtsOutput | null>("synthesizeTts", { text, voice, forceRefresh });
  } catch (error) {
    if (isAuthError(error)) throw error;
    return null;
  }
}
