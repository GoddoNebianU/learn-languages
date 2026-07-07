"use client";

import { Volume2, RefreshCw } from "lucide-react";
import { IconButton } from "@/design-system/icon-button";
import { useTranslations } from "next-intl";
import { useCallback } from "react";

interface SpeakButtonsProps {
  text: string;
  playOrReplay: (text: string) => Promise<void>;
  regenerate: (text: string) => Promise<void>;
  isLoading: boolean;
  size?: number;
  className?: string;
  /** Called when play/regenerate fails. Use isAuthError() to distinguish auth failures. */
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
  onError,
  isLoggedIn = true,
}: SpeakButtonsProps) {
  const t = useTranslations("common");

  const safeCall = useCallback(
    (fn: (text: string) => Promise<void>) => {
      if (!isLoggedIn) {
        onError?.(new Error("Unauthorized"));
        return;
      }
      fn(text).catch((err) => {
        if (onError) onError(err);
      });
    },
    [text, onError, isLoggedIn],
  );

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
