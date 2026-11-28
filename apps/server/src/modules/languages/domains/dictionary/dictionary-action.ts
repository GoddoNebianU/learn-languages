import {
  type ActionOutputLookUpDictionary,
  validateActionInputLookUpDictionary,
} from "./dictionary-action-dto";
import {
  getLanguagesAi,
  requireAiUserId,
  rethrowAsAppError,
} from "@/modules/languages/ai";
import { withActionErrorHandling } from "@/modules/languages/action-result";

export async function actionLookUpDictionary(
  input: unknown,
): Promise<ActionOutputLookUpDictionary> {
  return withActionErrorHandling(
    async () => {
      const validated = validateActionInputLookUpDictionary(input);
      await requireAiUserId();

      const result = await getLanguagesAi()
        .genDictionary({
          text: validated.text,
          queryLang: validated.queryLang,
          definitionLang: validated.definitionLang,
          context: validated.context ?? undefined,
          forceRefresh: validated.forceRefresh,
        })
        .catch(rethrowAsAppError);

      return { success: true, message: "Lookup successful", data: result };
    },
    "Dictionary lookup failed",
    "Lookup failed",
  );
}
