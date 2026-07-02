"use server";

import { executeDictionaryLookup } from "@/lib/bigmodel/dictionary/orchestrator";
import { createLogger } from "@/lib/logger";
import { LookUpError } from "@/lib/errors";
import {
  ActionInputLookUpDictionary,
  ActionOutputLookUpDictionary,
  validateActionInputLookUpDictionary,
} from "./dictionary-action-dto";
import { serviceGetCardByWord } from "@/modules/card/card-service";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { repoGetUserIdByDeckId } from "@/modules/deck/deck-repository";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import { getCached, setCached, normalizeText } from "@/modules/ai-cache/ai-cache-service";
import { checkRateLimit, rateLimitMessage } from "@/modules/rate-limit/rate-limit-service";

const log = createLogger("dictionary-action");

export async function actionLookUpDictionary(
  input: unknown
): Promise<ActionOutputLookUpDictionary> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, message: "Unauthorized" };

    const validated = validateActionInputLookUpDictionary(input);

    if (validated.deckId) {
      const deckOwnerId = await repoGetUserIdByDeckId(validated.deckId);
      if (!deckOwnerId || deckOwnerId !== userId) {
        return { success: false, message: "Unauthorized" };
      }
    }

    const cacheParams = {
      text: normalizeText(validated.text),
      queryLang: validated.queryLang,
      definitionLang: validated.definitionLang,
    };

    if (!validated.forceRefresh) {
      const cached = await getCached<ActionOutputLookUpDictionary["data"]>("dictionary", cacheParams);
      if (cached) return { success: true, message: "Lookup (cached)", data: cached };
    }

    const rl = await checkRateLimit(userId);
    if (!rl.allowed) return { success: false, message: rateLimitMessage(rl.used, rl.limit) };

    const result = await executeDictionaryLookup(
      validated.text,
      validated.queryLang,
      validated.definitionLang,
      validated.deckId
        ? {
            shouldContinue: async (standardForm: string) => {
              const card = await serviceGetCardByWord({
                deckId: validated.deckId!,
                word: standardForm,
              });
              if (card) {
                const cachedEntries = card.meanings.map((m) => ({
                  ipa: card.ipa ?? undefined,
                  definition: m.definition,
                  partOfSpeech: m.partOfSpeech ?? undefined,
                  example: m.examples[0]?.example ?? "",
                }));
                return { continue: false, cachedEntries };
              }
              return { continue: true };
            },
          }
        : undefined
    );

    await setCached("dictionary", cacheParams, result);

    await logActivity({
      userId,
      action: ACTIVITY_ACTIONS.DICTIONARY.LOOKUP,
      entityType: "dictionary",
      metadata: {
        text: validated.text,
        queryLang: validated.queryLang,
        definitionLang: validated.definitionLang,
      },
    });

    return {
      success: true,
      message: "Lookup successful",
      data: result,
    };
  } catch (e) {
    if (e instanceof LookUpError) {
      return { success: false, message: e.message };
    }
    log.error("Dictionary lookup failed", { error: e instanceof Error ? e.message : String(e) });
    return { success: false, message: "Lookup failed" };
  }
}
