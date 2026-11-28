import { z } from "zod";

export type AiOperation =
  "translate" | "dictionary" | "ipa" | "language" | "tts" | "explain";

export type AIGatewayErrorCode =
  | "UNAUTHORIZED"
  | "RATE_LIMITED"
  | "BAD_REQUEST"
  | "UPSTREAM_ERROR"
  | "SERVICE_UNAVAILABLE";

export class AIGatewayError extends Error {
  readonly code: AIGatewayErrorCode;

  constructor(message: string, code: AIGatewayErrorCode) {
    super(message);
    this.name = "AIGatewayError";
    this.code = code;
  }
}

export type TSharedTranslationResult = {
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceIpa: string;
  targetIpa: string;
};

export const sharedTranslationResultSchema: z.ZodType<TSharedTranslationResult> =
  z.object({
    sourceText: z.string(),
    translatedText: z.string(),
    sourceLanguage: z.string(),
    targetLanguage: z.string(),
    sourceIpa: z.string(),
    targetIpa: z.string(),
  });

export type TtsOutput = {
  audio: string;
  contentType: string;
};

export const ttsOutputSchema: z.ZodType<TtsOutput> = z.object({
  audio: z.string(),
  contentType: z.string(),
});

export type InflectionChainItem = {
  term: string;
  note?: string;
};

export type InflectionNoteData = {
  leadIn: string;
  chain: InflectionChainItem[];
};

export const inflectionChainItemSchema: z.ZodType<InflectionChainItem> =
  z.object({
    term: z.string(),
    note: z.string().optional(),
  });

export const inflectionNoteSchema: z.ZodType<InflectionNoteData> = z.object({
  leadIn: z.string(),
  chain: z.array(inflectionChainItemSchema).min(1),
});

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

export const serviceOutputLookUpSchema: z.ZodType<ServiceOutputLookUp> =
  z.object({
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

export type ServiceOutputExplain = string;

export const serviceOutputExplainSchema: z.ZodType<ServiceOutputExplain> = z
  .string()
  .min(1);

export const OPERATION_SCHEMAS = {
  translate: sharedTranslationResultSchema,
  dictionary: serviceOutputLookUpSchema,
  ipa: z.string(),
  language: z.string(),
  tts: ttsOutputSchema,
  explain: serviceOutputExplainSchema,
} satisfies Record<AiOperation, z.ZodType>;

export function getOperationSchema(operation: string): z.ZodType | undefined {
  return OPERATION_SCHEMAS[operation as AiOperation];
}
