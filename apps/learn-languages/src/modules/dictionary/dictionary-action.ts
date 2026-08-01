"use server";

import {
  ActionOutputLookUpDictionary,
  validateActionInputLookUpDictionary,
} from "./dictionary-action-dto";
import { serviceDictionaryLookup } from "./dictionary-service";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { callAI } from "@/lib/ai/gateway";
import { UNAUTHORIZED_RESULT, withActionErrorHandling } from "@/lib/action-result";

export async function actionLookUpDictionary(
  input: unknown
): Promise<ActionOutputLookUpDictionary> {
  return withActionErrorHandling(
    async () => {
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
        userId
      );

      return { success: true, message: "Lookup successful", data: result };
    },
    "Dictionary lookup failed",
    "Lookup failed"
  );
}
