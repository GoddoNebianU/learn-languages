/**
 * Play / regenerate TTS button pair shared by every speakable surface.
 *
 * Auth failures are handled centrally through `useAuthToast` (host login
 * redirect); non-auth failures go to the caller's `onError`.
 */
import { RefreshCw, Volume2 } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";

import { IconButton } from "@goddonebianu/design-system/icon-button";

import { useAuthToast } from "@/lib/use-auth-toast";
import { isAuthError } from "@/lib/auth-error";
import { DEFAULT_TTS_VOICE, type TtsVoice } from "@/lib/preferences";

interface SpeakButtonsProps {
  text: string;
  playOrReplay: (text: string, voice: TtsVoice) => Promise<void>;
  regenerate: (text: string, voice: TtsVoice) => Promise<void>;
  isLoading: boolean;
  size?: number;
  className?: string;
  /** Per-line voice (course dialogue/article speakers); defaults to female. */
  voice?: TtsVoice;
  /** Called for non-auth playback failures. Auth failures never reach it. */
  onError?: (error: unknown) => void;
  /** When false, shows the login toast immediately instead of calling TTS. */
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
  const { t } = useTranslation();
  const { handleError } = useAuthToast();

  const safeCall = (fn: (text: string, voice: TtsVoice) => Promise<void>) => {
    if (!isLoggedIn) {
      handleError(new Error("Unauthorized"), t("common.pleaseLogin"));
      return;
    }
    fn(text, voice).catch((error) => {
      // The session may have expired since render — re-check here.
      if (isAuthError(error)) {
        handleError(error, t("common.pleaseLogin"));
        return;
      }
      onError?.(error);
    });
  };

  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      <IconButton
        size={size + 4}
        onClick={() => safeCall(playOrReplay)}
        loading={isLoading}
        aria-label={t("common.playAudio")}
        className="text-gray-400 hover:text-primary-500"
      >
        <Volume2 size={size} />
      </IconButton>
      <IconButton
        size={size + 4}
        onClick={() => safeCall(regenerate)}
        disabled={isLoading}
        aria-label={t("common.regenerateAudio")}
        className="text-gray-300 hover:text-primary-500"
      >
        <RefreshCw size={size - 2} />
      </IconButton>
    </span>
  );
}
