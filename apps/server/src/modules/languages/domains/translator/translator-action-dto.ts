import type { TSharedTranslationResult } from "@/modules/languages/types";
import {
  LENGTH_MAX_LANGUAGE,
  LENGTH_MIN_LANGUAGE,
  LENGTH_MAX_TRANSLATOR_TEXT,
  LENGTH_MIN_TRANSLATOR_TEXT,
} from "@/modules/languages/constants";
import { generateValidator } from "@/modules/languages/validate";
import z from "zod";

const schemaActionInputTranslateText = z.object({
  sourceText: z
    .string()
    .min(LENGTH_MIN_TRANSLATOR_TEXT)
    .max(LENGTH_MAX_TRANSLATOR_TEXT),
  targetLanguage: z.string().min(LENGTH_MIN_LANGUAGE).max(LENGTH_MAX_LANGUAGE),
  forceRetranslate: z.boolean().optional().default(false),
  needIpa: z.boolean().optional().default(true),
  userId: z.string().optional(),
  sourceLanguage: z
    .string()
    .min(LENGTH_MIN_LANGUAGE)
    .max(LENGTH_MAX_LANGUAGE)
    .optional(),
});

export const validateActionInputTranslateText = generateValidator(
  schemaActionInputTranslateText,
);

export type ActionOutputTranslateText = {
  message: string;
  success: boolean;
  data?: TSharedTranslationResult;
};
