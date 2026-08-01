import { z } from "zod";

export type TSharedTranslationResult = {
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceIpa: string;
  targetIpa: string;
};

/**
 * Schema for validating cached translation results read from AiCache.
 * Kept next to the type so they cannot silently drift.
 */
export const sharedTranslationResultSchema: z.ZodType<TSharedTranslationResult> = z.object({
  sourceText: z.string(),
  translatedText: z.string(),
  sourceLanguage: z.string(),
  targetLanguage: z.string(),
  sourceIpa: z.string(),
  targetIpa: z.string(),
});
