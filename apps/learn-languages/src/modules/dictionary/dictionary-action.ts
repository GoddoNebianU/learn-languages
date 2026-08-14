"use server";

import {
  type ActionOutputLookUpDictionary,
  validateActionInputLookUpDictionary,
} from "./dictionary-action-dto";
import type { ServiceOutputLookUp } from "./dictionary-service-dto";
import { callAI } from "@/lib/ai/gateway";
import { withActionErrorHandling } from "@/lib/action-result";

export async function actionLookUpDictionary(
  input: unknown
): Promise<ActionOutputLookUpDictionary> {
  return withActionErrorHandling(
    async () => {
      const validated = validateActionInputLookUpDictionary(input);

      const result = await callAI<ServiceOutputLookUp>(
        "dictionary",
        {
          text: validated.text,
          queryLang: validated.queryLang,
          definitionLang: validated.definitionLang,
          context: validated.context ?? undefined,
        },
        validated.forceRefresh
      );

      return { success: true, message: "Lookup successful", data: result };
    },
    "Dictionary lookup failed",
    "Lookup failed"
  );
}
