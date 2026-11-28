import type { TtsOutput } from "@/modules/languages/types";
import type { TtsVoice } from "@/modules/languages/constants";
import { DEFAULT_TTS_VOICE } from "@/modules/languages/constants";
import {
  getLanguagesAi,
  requireAiUserId,
  rethrowAsAppError,
} from "@/modules/languages/ai";
import { isAuthError } from "@/modules/languages/auth-error";

/** 客户端 TTS action：合成在进程内 AI 服务执行。失败返回 null（认证错误重抛）。 */
export async function synthesizeTts(
  text: string,
  voice: TtsVoice = DEFAULT_TTS_VOICE,
  _forceRefresh = false,
): Promise<TtsOutput | null> {
  try {
    await requireAiUserId();
    return await getLanguagesAi()
      .ttsExecutor(text, voice)
      .catch(rethrowAsAppError);
  } catch (e) {
    if (isAuthError(e)) throw e;
    return null;
  }
}
