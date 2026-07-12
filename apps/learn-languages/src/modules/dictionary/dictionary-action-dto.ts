import z from "zod";
import { generateValidator } from "@/utils/validate";

const schemaActionLookUpDictionary = z.object({
  text: z.string().min(1),
  queryLang: z.string().min(1),
  definitionLang: z.string().min(1),
  deckId: z.number().int().positive().optional(),
  context: z.string().max(500).optional(),
  forceRefresh: z.boolean().optional().default(false),
});

export const validateActionInputLookUpDictionary = generateValidator(schemaActionLookUpDictionary);

export type ActionOutputLookUpDictionary = {
  success: boolean;
  message: string;
  data?: {
    standardForm: string;
    entries: Array<{
      ipa?: string;
      definition: string;
      partOfSpeech?: string;
      example: string;
      exampleTranslation?: string;
    }>;
    alreadyExists?: boolean;
    inflectionNote?: string;
  };
};
