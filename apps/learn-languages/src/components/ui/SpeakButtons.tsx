"use client";

import { Volume2, RefreshCw } from "lucide-react";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { useTranslations } from "next-intl";
import type { TtsVoice } from "@/shared/constants/preferences";
import { DEFAULT_TTS_VOICE } from "@/shared/constants/preferences";
import { useAuthToast } from "@/hooks/useAuthToast";
import { isAuthError } from "@/lib/auth-error";

interface SpeakButtonsProps {
  text: string;
  playOrReplay: (text: string, voice: TtsVoice) => Promise<void>;
  regenerate: (text: string, voice: TtsVoice) => Promise<void>;
  isLoading: boolean;
  size?: number;
  className?: string;
  /** TTS 音色性别，课程对话行/文章按朗读者性别传入；默认 female。 */
  voice?: TtsVoice;
  /**
   * Called when play/regenerate fails with a NON-auth error.
   * Auth failures (not logged in / session expired) are handled centrally
   * inside SpeakButtons via the login toast, so callers never need to wire up
   * auth UX — and this callback is never invoked for auth errors.
   */
  onError?: (error: unknown) => void;
  /** When false, shows auth error immediately instead of attempting TTS. Default true. */
  isLoggedIn?: boolean;
}

export function SpeakButtons({
  text,
  playOrReplay,
  regenerate,
  isLoading,
  size = 16,
  className = "",
  voice = DEFAULT_TTS_VOICE,
  onError,
  isLoggedIn = true,
}: SpeakButtonsProps) {
  const t = useTranslations("common");
  const { handleError } = useAuthToast();

  const safeCall = (fn: (text: string, voice: TtsVoice) => Promise<void>) => {
    if (!isLoggedIn) {
      handleError(new Error("Unauthorized"), t("pleaseLogin"));
      return;
    }
    fn(text, voice).catch((err) => {
      // isLoggedIn can be stale (session expired since render): re-check here.
      if (isAuthError(err)) {
        handleError(err, t("pleaseLogin"));
        return;
      }
      onError?.(err);
    });
  };

  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      <IconButton
        size={size + 4}
        onClick={() => safeCall(playOrReplay)}
        loading={isLoading}
        aria-label={t("playAudio")}
        className="text-gray-400 hover:text-primary-500"
      >
        <Volume2 size={size} />
      </IconButton>
      <IconButton
        size={size + 4}
        onClick={() => safeCall(regenerate)}
        disabled={isLoading}
        aria-label={t("regenerateAudio")}
        className="text-gray-300 hover:text-primary-500"
      >
        <RefreshCw size={size - 2} />
      </IconButton>
    </span>
  );
}
