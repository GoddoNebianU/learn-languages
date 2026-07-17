import { z } from "zod";

export interface ReadingToken {
  text: string;
  index: number;
}

export interface ReadingAlignment {
  sourceIndices: number[];
  targetIndices: number[];
}

export interface ReadingSentencePair {
  sourceSentence: string;
  translatedSentence: string;
  sourceTokens: ReadingToken[];
  targetTokens: ReadingToken[];
  alignments: ReadingAlignment[];
}

export interface ReadingResult {
  sourceLanguage: string;
  targetLanguage: string;
  sentences: ReadingSentencePair[];
}

const readingTokenSchema = z.object({ text: z.string(), index: z.number() });
const readingAlignmentSchema = z.object({
  sourceIndices: z.array(z.number()),
  targetIndices: z.array(z.number()),
});

/** Schema for validating cached reading results read from AiCache. */
export const readingResultSchema: z.ZodType<ReadingResult> = z.object({
  sourceLanguage: z.string(),
  targetLanguage: z.string(),
  sentences: z.array(
    z.object({
      sourceSentence: z.string(),
      translatedSentence: z.string(),
      sourceTokens: z.array(readingTokenSchema),
      targetTokens: z.array(readingTokenSchema),
      alignments: z.array(readingAlignmentSchema),
    }),
  ),
});
