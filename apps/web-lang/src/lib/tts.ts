import { callAction, ApiError } from "@/lib/api";

import type { TtsOutput } from "@/lib/lang-types";
import { DEFAULT_TTS_VOICE, type TtsVoice } from "@/lib/preferences";

export async function synthesizeTts(
  text: string,
  voice: TtsVoice = DEFAULT_TTS_VOICE,
  forceRefresh = false
) {
  const result = await callAction<TtsOutput>("synthesizeTts", { text, voice, forceRefresh });
  if (!result.success || !result.data) throw new ApiError(result.message, 200, result.code);
  return result.data;
}
