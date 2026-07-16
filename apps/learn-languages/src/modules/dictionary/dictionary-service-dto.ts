import { z } from "zod";

export type ServiceOutputLookUp = {
  standardForm: string;
  entries: Array<{
    ipa?: string;
    definition: string;
    partOfSpeech?: string;
    example: string;
    exampleTranslation?: string;
  }>;
  inflectionNote?: string;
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
  inflectionNote: z.string().optional(),
});
