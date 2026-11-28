import { useTranslation } from "@lernu/i18n/react";

import { errorMessage } from "@/lib/errors";

export function useFileUpload() {
  const { t } = useTranslation();

  const uploadFile = (
    file: File,
    onSuccess: (url: string) => void,
    onError?: (error: Error) => void
  ) => {
    try {
      const maxSize = 1000 * 1024 * 1024;
      if (file.size > maxSize) {
        throw new Error(
          `${t("common.fileSizeExceedsLimit")} (${(file.size / 1024 / 1024).toFixed(2)}MB > 1000MB)`
        );
      }

      const url = URL.createObjectURL(file);
      onSuccess(url);
    } catch (error) {
      onError?.(new Error(errorMessage(error, t("common.uploadFailed"))));
    }
  };

  const uploadVideo = (onVideoUpload: (url: string) => void, onError?: (error: Error) => void) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "video/*";

    input.onchange = (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement)) return;
      const file = target.files?.[0];
      if (file) {
        if (!file.type.startsWith("video/")) {
          onError?.(new Error(t("common.selectValidVideoFile")));
          return;
        }
        uploadFile(file, onVideoUpload, onError);
      }
    };

    input.onerror = () => {
      onError?.(new Error(t("common.fileSelectionFailed")));
    };

    input.click();
  };

  const uploadSubtitle = (
    onSubtitleUpload: (url: string) => void,
    onError?: (error: Error) => void
  ) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".srt";

    input.onchange = (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement)) return;
      const file = target.files?.[0];
      if (file) {
        if (!file.name.toLowerCase().endsWith(".srt")) {
          onError?.(new Error(t("common.selectSrtFile")));
          return;
        }
        uploadFile(file, onSubtitleUpload, onError);
      }
    };

    input.onerror = () => {
      onError?.(new Error(t("common.fileSelectionFailed")));
    };

    input.click();
  };

  return {
    uploadVideo,
    uploadSubtitle,
  };
}
