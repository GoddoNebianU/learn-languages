"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";

export function useFileUpload() {
  const t = useTranslations("common");

  const uploadFile = useCallback(
    (file: File, onSuccess: (url: string) => void, onError?: (error: Error) => void) => {
      try {
        const maxSize = 1000 * 1024 * 1024;
        if (file.size > maxSize) {
          throw new Error(`${t("fileSizeExceedsLimit")} (${(file.size / 1024 / 1024).toFixed(2)}MB > 1000MB)`);
        }

        const url = URL.createObjectURL(file);
        onSuccess(url);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : t("uploadFailed");
        onError?.(new Error(errorMessage));
      }
    },
    [t]
  );

  const uploadVideo = useCallback(
    (onVideoUpload: (url: string) => void, onError?: (error: Error) => void) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "video/*";

      input.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          if (!file.type.startsWith("video/")) {
            onError?.(new Error(t("selectValidVideoFile")));
            return;
          }
          uploadFile(file, onVideoUpload, onError);
        }
      };

      input.onerror = () => {
        onError?.(new Error(t("fileSelectionFailed")));
      };

      input.click();
    },
    [uploadFile, t]
  );

  const uploadSubtitle = useCallback(
    (onSubtitleUpload: (url: string) => void, onError?: (error: Error) => void) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".srt";

      input.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          if (!file.name.toLowerCase().endsWith(".srt")) {
            onError?.(new Error(t("selectSrtFile")));
            return;
          }
          uploadFile(file, onSubtitleUpload, onError);
        }
      };

      input.onerror = () => {
        onError?.(new Error(t("fileSelectionFailed")));
      };

      input.click();
    },
    [uploadFile, t]
  );

  return {
    uploadVideo,
    uploadSubtitle,
  };
}
