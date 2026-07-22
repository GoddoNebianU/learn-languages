import { z } from "zod";
import type { InflectionChainItem, InflectionNoteData } from "@/shared/types/dictionary-type";

export interface DictionaryContext {
  queryLang: string;
  definitionLang: string;
}

export interface PreprocessResult {
  isValid: boolean;
  inputType: "word" | "phrase";
  standardForm: string;
  confidence: "high" | "medium" | "low";
  reason: string;
  inflectionNote?: InflectionNoteData;
}

/**
 * Zod schemas for the structured inflection note.
 *
 * Exported so `dictionary-service-dto.ts` can reuse them for the cache-schema
 * registry without duplicating the shape.
 */
export const inflectionChainItemSchema: z.ZodType<InflectionChainItem> = z.object({
  term: z.string(),
  note: z.string().optional(),
});

export const inflectionNoteSchema: z.ZodType<InflectionNoteData> = z.object({
  leadIn: z.string(),
  chain: z.array(inflectionChainItemSchema).min(1),
});

/**
 * Schema for validating LLM preprocess output.
 *
 * `inputType` and `confidence` use `.transform()` to normalize values the LLM
 * occasionally returns in Chinese ("高"/"中"/"低") or unexpected forms, keeping
 * the output type matching `PreprocessResult` while preserving the tolerance
 * `validatePreprocessResult` previously provided.
 */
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

export const entriesGenerationResultSchema: z.ZodType<EntriesGenerationResult> = z.object({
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
