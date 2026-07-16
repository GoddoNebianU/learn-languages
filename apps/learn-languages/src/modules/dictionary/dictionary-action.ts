"use server";

import { createLogger } from "@/lib/logger";
import { LookUpError, errorMessage } from "@/lib/errors";
import {
  ActionOutputLookUpDictionary,
  validateActionInputLookUpDictionary,
} from "./dictionary-action-dto";
import { serviceDictionaryLookup } from "./dictionary-service";
import { getCurrentUserId } from "@/modules/shared/action-utils";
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

    const result = await callAI(
      "dictionary",
      {
        text: validated.text,
        queryLang: validated.queryLang,
        definitionLang: validated.definitionLang,
      },
      validated.forceRefresh,
      () =>
        serviceDictionaryLookup({
          text: validated.text,
          queryLang: validated.queryLang,
          definitionLang: validated.definitionLang,
          options: {
            context: validated.context,
            forceRefresh: validated.forceRefresh,
          },
        }),
      undefined,
      userId,
    );

    return { success: true, message: "Lookup successful", data: result };
  } catch (e) {
    if (e instanceof LookUpError) return { success: false, message: e.message };
    if (e instanceof AIGatewayError) return { success: false, message: e.message };
    log.error("Dictionary lookup failed", { error: errorMessage(e) });
    return { success: false, message: "Lookup failed" };
  }
}
