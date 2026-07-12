"use server";

import { createLogger } from "@/lib/logger";
import { LookUpError } from "@/lib/errors";
import {
  ActionOutputLookUpDictionary,
  validateActionInputLookUpDictionary,
} from "./dictionary-action-dto";
import { serviceDictionaryLookup } from "./dictionary-service";
import { serviceGetCardByWord } from "@/modules/card/card-service";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { repoGetUserIdByDeckId } from "@/modules/deck/deck-repository";
import { callAI, AIGatewayError } from "@/lib/ai/gateway";
import { UNAUTHORIZED_RESULT } from "@/lib/action-result";

const log = createLogger("dictionary-action");

export async function actionLookUpDictionary(
  input: unknown
): Promise<ActionOutputLookUpDictionary> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;

    const validated = validateActionInputLookUpDictionary(input);

    if (validated.deckId) {
      const deckOwnerId = await repoGetUserIdByDeckId(validated.deckId);
      if (!deckOwnerId || deckOwnerId !== userId) {
        return UNAUTHORIZED_RESULT;
      }
    }

    const result = await callAI(
      "dictionary",
      {
        text: validated.text,
        queryLang: validated.queryLang,
        definitionLang: validated.definitionLang,
      },
      validated.forceRefresh,
      () => serviceDictionaryLookup(
        {
          text: validated.text,
          queryLang: validated.queryLang,
          definitionLang: validated.definitionLang,
          options: {
            context: validated.context,
            ...(validated.deckId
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
                        exampleTranslation: m.examples[0]?.translation ?? undefined,
                      }));
                      return { continue: false, cachedEntries };
                    }
                    return { continue: true };
                  },
                }
              : {}),
          },
        }
      ),
    );

    return { success: true, message: "Lookup successful", data: result };
  } catch (e) {
    if (e instanceof LookUpError) return { success: false, message: e.message };
    if (e instanceof AIGatewayError) return { success: false, message: e.message };
    log.error("Dictionary lookup failed", { error: e instanceof Error ? e.message : String(e) });
    return { success: false, message: "Lookup failed" };
  }
}
