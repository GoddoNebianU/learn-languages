import {
  type ActionOutputTranslateText,
  validateActionInputTranslateText,
} from "./translator-action-dto";
import { createLogger } from "@/modules/languages/logging";
import {
  getLanguagesAi,
  requireAiUserId,
  rethrowAsAppError,
} from "@/modules/languages/ai";
import { withActionErrorHandling } from "@/modules/languages/action-result";
import { errorMessage } from "@/lib/errors";

const log = createLogger("translator-action");

export const actionTranslateText = async (
  input: unknown,
): Promise<ActionOutputTranslateText> => {
  return withActionErrorHandling(
    async () => {
      const validated = validateActionInputTranslateText(input);
      await requireAiUserId();
      const result = await getLanguagesAi()
        .translateText({
          sourceText: validated.sourceText,
          sourceLanguage: validated.sourceLanguage || "auto",
          targetLanguage: validated.targetLanguage,
          needIpa: validated.needIpa,
        })
        .catch(rethrowAsAppError);
      return { success: true, message: "Translation completed", data: result };
    },
    "Translation failed",
    "Translation failed",
  );
};

export const genIPA = async (text: string): Promise<string> => {
  try {
    await requireAiUserId();
    return await getLanguagesAi().genIPA({ text });
  } catch (e) {
    log.error("genIPA failed", { error: errorMessage(e) });
    return "";
  }
};

export const genLanguage = async (text: string): Promise<string> => {
  try {
    await requireAiUserId();
    return await getLanguagesAi().genLanguage({ text });
  } catch (e) {
    log.error("genLanguage failed", { error: errorMessage(e) });
    return "";
  }
};
