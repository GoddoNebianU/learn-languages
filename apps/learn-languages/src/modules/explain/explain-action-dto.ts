import { z } from "zod";
import { generateValidator } from "@/utils/validate";

const schemaActionExplainText = z.object({
  text: z.string().min(1),
  queryLang: z.string().min(1),
  definitionLang: z.string().min(1),
  forceRefresh: z.boolean().optional().default(false),
});

export const validateActionInputExplainText = generateValidator(schemaActionExplainText);

export type ActionOutputExplainText = {
  success: boolean;
  message: string;
  data?: {
    translation: string;
    patterns: string;
    words: string;
    notes: string;
  };
};
