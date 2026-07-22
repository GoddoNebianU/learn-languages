import { z } from "zod";
import type { InflectionNoteData } from "@/shared/types/dictionary-type";
import { inflectionNoteSchema } from "@/lib/ai/dictionary/types";

export type ServiceOutputLookUp = {
  standardForm: string;
  entries: Array<{
    ipa?: string;
    definition: string;
    partOfSpeech?: string;
    example: string;
    exampleTranslation?: string;
  }>;
  inflectionNote?: InflectionNoteData;
};

/** Schema for validating cached dictionary lookup results read from AiCache. */
export const serviceOutputLookUpSchema: z.ZodType<ServiceOutputLookUp> = z.object({
  standardForm: z.string(),
  entries: z.array(
    z.object({
      ipa: z.string().optional(),
      definition: z.string(),
      partOfSpeech: z.string().optional(),
      example: z.string(),
      exampleTranslation: z.string().optional(),
    }),
  ),
  inflectionNote: inflectionNoteSchema
    .nullable()
    .optional()
    .transform((v) => v ?? undefined),
});
