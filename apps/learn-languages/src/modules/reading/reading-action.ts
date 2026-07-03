"use server";

import { serviceReadText } from "./reading-service";
import {
  ActionOutputReadText,
  validateActionInputReadText,
} from "./reading-action-dto";
import { createLogger } from "@/lib/logger";
import { ValidateError } from "@/lib/errors";
import { callAI, AIGatewayError } from "@/lib/ai/gateway";

const log = createLogger("reading-action");

export const actionReadText = async (input: unknown): Promise<ActionOutputReadText> => {
  try {
    const validated = validateActionInputReadText(input);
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
    if (e instanceof ValidateError) return { success: false, message: e.message };
    if (e instanceof AIGatewayError) return { success: false, message: e.message };
    log.error("Reading translation failed", { error: e instanceof Error ? e.message : String(e) });
    return { success: false, message: "Reading translation failed" };
  }
};
