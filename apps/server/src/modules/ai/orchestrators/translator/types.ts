import { z } from "zod";

export interface LanguageDetectionResult {
  sourceLanguage: string;
  confidence: "high" | "medium" | "low";
}

export const languageDetectionResultSchema: z.ZodType<LanguageDetectionResult> =
  z.object({
    sourceLanguage: z.string(),
    confidence: z.enum(["high", "medium", "low"]).catch("low"),
  });

export interface TranslationLLMResponse {
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceIpa?: string;
  targetIpa?: string;
}
