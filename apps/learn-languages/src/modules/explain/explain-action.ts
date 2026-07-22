"use server";

import {
  ActionOutputExplainText,
  validateActionInputExplainText,
} from "./explain-action-dto";
import { serviceExplainText } from "./explain-service";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { callAI } from "@/lib/ai/gateway";
import { UNAUTHORIZED_RESULT, withActionErrorHandling } from "@/lib/action-result";

/**
 * Generate a learner-facing explanation (translation + sentence patterns +
 * per-word morphology + supplementary notes) for a sentence or paragraph.
 *
 * `text` is the sentence (dialogue line) or paragraph (article block) the
 * learner clicked into. Results are cached via the AI gateway under the
 * "explain" operation.
 */
export async function actionExplainText(
  input: unknown,
): Promise<ActionOutputExplainText> {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;

    const validated = validateActionInputExplainText(input);

    const result = await callAI(
      "explain",
      {
        text: validated.text,
        queryLang: validated.queryLang,
        definitionLang: validated.definitionLang,
      },
      validated.forceRefresh,
      () =>
        serviceExplainText({
          text: validated.text,
          queryLang: validated.queryLang,
          definitionLang: validated.definitionLang,
          options: {
            forceRefresh: validated.forceRefresh,
          },
        }),
      userId,
    );

    return { success: true, message: "Explanation generated", data: result };
  }, "Text explanation failed", "Explanation failed");
}
