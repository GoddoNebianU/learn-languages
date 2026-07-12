"use server";

import { serviceGenIPA, serviceGenLanguage, serviceTranslateText } from "./translator-service";
import {
  ActionOutputTranslateText,
  validateActionInputTranslateText,
} from "./translator-action-dto";
import { createLogger } from "@/lib/logger";
import { callAI, AIGatewayError } from "@/lib/ai/gateway";
import { withActionErrorHandling } from "@/lib/action-result";

const log = createLogger("translator-action");

export const actionTranslateText = async (input: unknown): Promise<ActionOutputTranslateText> => {
  return withActionErrorHandling(async () => {
    const validated = validateActionInputTranslateText(input);
    try {
      const result = await callAI(
        "translate",
        {
          sourceText: validated.sourceText,
          sourceLanguage: validated.sourceLanguage || "auto",
          targetLanguage: validated.targetLanguage,
        },
        validated.forceRetranslate,
        () => serviceTranslateText(validated),
      );
      return { success: true, message: "Translation completed", data: result };
    } catch (e) {
      if (e instanceof AIGatewayError) return { success: false, message: e.message };
      throw e;
    }
  }, "Translation failed", "Translation failed");
};

export const genIPA = async (text: string, forceRefresh = false): Promise<string> => {
  try {
    return await callAI("ipa", { text }, forceRefresh, () => serviceGenIPA({ text }));
  } catch (e) {
    log.error("genIPA failed", { error: e instanceof Error ? e.message : String(e) });
    return "";
  }
};

export const genLanguage = async (text: string, forceRefresh = false): Promise<string> => {
  try {
    return await callAI("language", { text }, forceRefresh, () => serviceGenLanguage({ text }));
  } catch (e) {
    log.error("genLanguage failed", { error: e instanceof Error ? e.message : String(e) });
    return "";
  }
};
