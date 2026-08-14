"use server";

import {
  type ActionOutputTranslateText,
  validateActionInputTranslateText,
} from "./translator-action-dto";
import type { ServiceOutputTranslateText } from "./translator-service-dto";
import { createLogger } from "@/lib/logger";
import { callAI } from "@/lib/ai/gateway";
import { withActionErrorHandling } from "@/lib/action-result";
import { errorMessage } from "@/lib/errors";

const log = createLogger("translator-action");

export const actionTranslateText = async (input: unknown): Promise<ActionOutputTranslateText> => {
  return withActionErrorHandling(
    async () => {
      const validated = validateActionInputTranslateText(input);
      const result = await callAI<ServiceOutputTranslateText>(
        "translate",
        {
          sourceText: validated.sourceText,
          sourceLanguage: validated.sourceLanguage || "auto",
          targetLanguage: validated.targetLanguage,
          needIpa: validated.needIpa,
        },
        validated.forceRetranslate
      );
      return { success: true, message: "Translation completed", data: result };
    },
    "Translation failed",
    "Translation failed"
  );
};

export const genIPA = async (text: string, forceRefresh = false): Promise<string> => {
  try {
    return await callAI<string>("ipa", { text }, forceRefresh);
  } catch (e) {
    log.error("genIPA failed", { error: errorMessage(e) });
    return "";
  }
};

export const genLanguage = async (text: string, forceRefresh = false): Promise<string> => {
  try {
    return await callAI<string>("language", { text }, forceRefresh);
  } catch (e) {
    log.error("genLanguage failed", { error: errorMessage(e) });
    return "";
  }
};
