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
 * 校验从 AiCache 读取的缓存翻译结果的 schema。与类型放在一起，避免静默漂移。
 */
export const sharedTranslationResultSchema: z.ZodType<TSharedTranslationResult> =
  z.object({
    sourceText: z.string(),
    translatedText: z.string(),
    sourceLanguage: z.string(),
    targetLanguage: z.string(),
    sourceIpa: z.string(),
    targetIpa: z.string(),
  });
