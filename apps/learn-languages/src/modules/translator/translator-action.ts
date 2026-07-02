"use server";

import { serviceGenIPA, serviceGenLanguage, serviceTranslateText } from "./translator-service";
import {
  ActionInputTranslateText,
  ActionOutputTranslateText,
  validateActionInputTranslateText,
} from "./translator-action-dto";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { createLogger } from "@/lib/logger";
import { ValidateError } from "@/lib/errors";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import { getCached, setCached, normalizeText } from "@/modules/ai-cache/ai-cache-service";
import { checkRateLimit, rateLimitMessage } from "@/modules/rate-limit/rate-limit-service";

const log = createLogger("translator-action");

export const actionTranslateText = async (input: unknown): Promise<ActionOutputTranslateText> => {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, message: "Unauthorized" };

    const validated = validateActionInputTranslateText(input);
    const cacheParams = {
      sourceText: normalizeText(validated.sourceText),
      sourceLanguage: validated.sourceLanguage || "auto",
      targetLanguage: validated.targetLanguage,
    };

    if (!validated.forceRetranslate) {
      const cached = await getCached<ActionOutputTranslateText["data"]>("translate", cacheParams);
      if (cached) return { success: true, message: "Translation (cached)", data: cached };
    }

    const rl = await checkRateLimit(userId);
    if (!rl.allowed) return { success: false, message: rateLimitMessage(rl.used, rl.limit) };

    const result = await serviceTranslateText(validated);
    await setCached("translate", cacheParams, result);
    await logActivity({
      userId,
      action: ACTIVITY_ACTIONS.TRANSLATOR.TRANSLATE,
      entityType: "translator",
      metadata: {
        sourceLanguage: validated.sourceLanguage,
        targetLanguage: validated.targetLanguage,
        textLength: validated.sourceText.length,
      },
    });
    return { success: true, message: "Translation completed", data: result };
  } catch (e) {
    if (e instanceof ValidateError) return { success: false, message: e.message };
    const errorMessage = e instanceof Error ? e.message : String(e);
    log.error("Translation failed", { error: errorMessage });
    return { success: false, message: `Translation failed: ${errorMessage}` };
  }
};

export const genIPA = async (text: string, forceRefresh = false): Promise<string> => {
  try {
    const cacheParams = { text: normalizeText(text) };
    if (!forceRefresh) {
      const cached = await getCached<string>("ipa", cacheParams);
      if (cached !== null) return cached;
    }
    const uid = await getCurrentUserId();
    if (uid) {
      const rl = await checkRateLimit(uid);
      if (!rl.allowed) return "";
    }
    const result = await serviceGenIPA({ text });
    await setCached("ipa", cacheParams, result);
    const userId = await getCurrentUserId();
    if (userId) {
      await logActivity({
        userId,
        action: ACTIVITY_ACTIONS.TRANSLATOR.GEN_IPA,
        entityType: "translator",
        metadata: { textLength: text.length },
      });
    }
    return result;
  } catch (e) {
    log.error("genIPA failed", { error: String(e) });
    return "";
  }
};

export const genLanguage = async (text: string, forceRefresh = false): Promise<string> => {
  try {
    const cacheParams = { text: normalizeText(text) };
    if (!forceRefresh) {
      const cached = await getCached<string>("language", cacheParams);
      if (cached !== null) return cached;
    }
    const uid = await getCurrentUserId();
    if (uid) {
      const rl = await checkRateLimit(uid);
      if (!rl.allowed) return "";
    }
    const result = await serviceGenLanguage({ text });
    await setCached("language", cacheParams, result);
    const userId = await getCurrentUserId();
    if (userId) {
      await logActivity({
        userId,
        action: ACTIVITY_ACTIONS.TRANSLATOR.GEN_LANGUAGE,
        entityType: "translator",
        metadata: { textLength: text.length },
      });
    }
    return result;
  } catch (e) {
    log.error("genLanguage failed", { error: String(e) });
    return "";
  }
};
