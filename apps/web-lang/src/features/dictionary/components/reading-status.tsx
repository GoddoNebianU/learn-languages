import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, ClipboardPaste } from "lucide-react";

import { Spinner } from "@goddonebianu/design-system/spinner";

export type ProcessingState = "idle" | "looking-up" | "saving" | "done" | "error";

type Translate = (key: string, values?: Record<string, unknown>) => string;

export function getStatusDisplay(
  state: ProcessingState,
  t: Translate,
  lastResult: { word: string; deckName: string } | null
): { icon: ReactNode; text: string } {
  switch (state) {
    case "looking-up":
      return {
        icon: (
          <Spinner size={20} className="text-primary-500" aria-label={t("dictionary.lookingUp")} />
        ),
        text: t("dictionary.lookingUp"),
      };
    case "saving":
      return {
        icon: (
          <Spinner size={20} className="text-primary-500" aria-label={t("dictionary.saving")} />
        ),
        text: t("dictionary.saving"),
      };
    case "done":
      return {
        icon: <CheckCircle2 className="h-5 w-5 text-green-500" />,
        text: lastResult
          ? t("dictionary.savedStatus", {
              word: lastResult.word,
              deckName: lastResult.deckName,
            })
          : "",
      };
    case "error":
      return {
        icon: <AlertCircle className="h-5 w-5 text-red-500" />,
        text: t("dictionary.saveFailed"),
      };
    default:
      return {
        icon: <ClipboardPaste className="h-5 w-5 text-gray-400" />,
        text: t("dictionary.pasteHint"),
      };
  }
}
