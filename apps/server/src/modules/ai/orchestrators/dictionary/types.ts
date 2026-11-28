import { z } from "zod";
import { inflectionNoteSchema, type InflectionNoteData } from "../../contracts";

export interface PreprocessResult {
  isValid: boolean;
  inputType: "word" | "phrase";
  standardForm: string;
  confidence: "high" | "medium" | "low";
  reason: string;
  inflectionNote?: InflectionNoteData;
}

export const preprocessResultSchema: z.ZodType<PreprocessResult> = z.object({
  isValid: z.boolean(),
  inputType: z.string().transform((v): "word" | "phrase" => {
    if (v === "word" || v === "phrase") return v;
    return "word";
  }),
  standardForm: z.string(),
  confidence: z.string().transform((v): "high" | "medium" | "low" => {
    const cv = v.toLowerCase();
    if (cv === "高" || cv === "high") return "high";
    if (cv === "中" || cv === "medium") return "medium";
    return "low";
  }),
  reason: z.string(),
  inflectionNote: inflectionNoteSchema
    .nullable()
    .optional()
    .transform((v) => v ?? undefined),
});

export interface EntriesGenerationResult {
  entries: Array<{
    ipa?: string;
    definition: string;
    partOfSpeech?: string;
    example: string;
    exampleTranslation?: string;
  }>;
}

export const entriesGenerationResultSchema: z.ZodType<EntriesGenerationResult> =
  z.object({
    entries: z.array(
      z.object({
        ipa: z.string().optional(),
        definition: z.string(),
        partOfSpeech: z.string().optional(),
        example: z.string(),
        exampleTranslation: z.string().optional(),
      }),
    ),
  });
