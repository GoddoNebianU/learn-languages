import { z } from "zod";

export interface Token {
  text: string;
  index: number;
}

export interface Alignment {
  sourceIndices: number[];
  targetIndices: number[];
}

export interface SentencePair {
  sourceSentence: string;
  translatedSentence: string;
  sourceTokens: Token[];
  targetTokens: Token[];
  alignments: Alignment[];
}

export interface ReadingResult {
  sourceLanguage: string;
  targetLanguage: string;
  sentences: SentencePair[];
}

export interface Stage1SentencePair {
  sourceSentence: string;
  translatedSentence: string;
}

export interface Stage1Response {
  sentencePairs: Stage1SentencePair[];
}

export const stage1ResponseSchema: z.ZodType<Stage1Response> = z.object({
  sentencePairs: z.array(
    z.object({
      sourceSentence: z.string(),
      translatedSentence: z.string(),
    }),
  ),
});

export interface Stage2SentenceResult {
  sourceTokens: string[];
  targetTokens: string[];
  alignments: Array<{
    sourceIndices: number[];
    targetIndices: number[];
  }>;
}

export const stage2SentenceResultSchema: z.ZodType<Stage2SentenceResult> = z.object({
  sourceTokens: z.array(z.string()),
  targetTokens: z.array(z.string()),
  alignments: z.array(
    z.object({
      sourceIndices: z.array(z.number()),
      targetIndices: z.array(z.number()),
    }),
  ),
});

export interface Stage2Response {
  sentences: Stage2SentenceResult[];
}
