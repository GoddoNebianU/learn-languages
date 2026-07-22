import { z } from "zod";
import { sharedTranslationResultSchema } from "@/shared/types/translator-type";
import { ttsOutputSchema } from "@/lib/ai/tts-types";
import { serviceOutputLookUpSchema } from "@/modules/dictionary/dictionary-service-dto";
import { serviceOutputExplainSchema } from "@/modules/explain/explain-service-dto";

/**
 * Every operation that can flow through the AI cache gateway.
 * Tightening callAI/getCached to this union means a typo'd or
 * unregistered operation is a compile error, not a silent cache miss.
 */
export type AiOperation = "translate" | "dictionary" | "ipa" | "language" | "tts" | "explain";

/**
 * One Zod schema per operation. `satisfies Record<AiOperation, z.ZodType>`
 * makes the compiler flag any operation added to the union above but
 * missing a schema here — the "forgot to validate" failure mode is
 * structurally impossible.
 */
const OPERATION_SCHEMAS = {
  translate: sharedTranslationResultSchema,
  dictionary: serviceOutputLookUpSchema,
  ipa: z.string(),
  language: z.string(),
  tts: ttsOutputSchema,
  explain: serviceOutputExplainSchema,
} satisfies Record<AiOperation, z.ZodType>;

/**
 * Look up the validation schema for an operation.
 * Returns undefined for unknown operations (defensive — callers fall
 * back to an unvalidated read rather than crashing).
 */
export function getOperationSchema(operation: string): z.ZodType | undefined {
  return OPERATION_SCHEMAS[operation as AiOperation];
}
