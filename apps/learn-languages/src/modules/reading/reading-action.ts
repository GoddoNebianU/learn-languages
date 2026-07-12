"use server";

import { serviceReadText } from "./reading-service";
import {
  ActionOutputReadText,
  validateActionInputReadText,
} from "./reading-action-dto";
import { callAI, AIGatewayError } from "@/lib/ai/gateway";
import { withActionErrorHandling } from "@/lib/action-result";

export const actionReadText = async (input: unknown): Promise<ActionOutputReadText> => {
  return withActionErrorHandling(async () => {
    const validated = validateActionInputReadText(input);
    try {
      const result = await callAI(
        "reading",
        {
          text: validated.text,
          sourceLanguage: validated.sourceLanguage || "auto",
          targetLanguage: validated.targetLanguage,
        },
        false,
        () => serviceReadText(validated),
      );
      return { success: true, message: "Reading translation completed", data: result };
    } catch (e) {
      if (e instanceof AIGatewayError) return { success: false, message: e.message };
      throw e;
    }
  }, "Reading translation failed", "Reading translation failed");
};
