import { z } from "zod";

/**
 * Shared DTO shapes for the public REST API under `/api/v1/cards` and
 * `/api/v1/decks/[id]/cards`. Kept separate from `card-action-dto.ts`
 * (which uses stricter validators for server actions) because the REST
 * layer applies looser defaults for external integrators.
 *
 * `examples` is required inside a meaning (matches the original PUT
 * validator); the POST wrapper adds an outer `.default([])` so a request
 * can omit the meanings array entirely.
 */

const restCardExampleSchema = z.object({
  example: z.string(),
  translation: z.string().nullable().optional(),
});

export const restCardMeaningSchema = z.object({
  partOfSpeech: z.string().nullable(),
  definition: z.string(),
  examples: z.array(restCardExampleSchema),
});

export const restCardCreateSchema = z.object({
  word: z.string().min(1),
  ipa: z.string().nullable().optional(),
  queryLang: z.string().optional().default("English"),
  cardType: z.enum(["WORD", "PHRASE", "SENTENCE"]).optional().default("WORD"),
  meanings: z.array(restCardMeaningSchema).optional().default([]),
});

export const restCardUpdateSchema = z.object({
  word: z.string().min(1).optional(),
  ipa: z.string().nullable().optional(),
  queryLang: z.string().optional(),
  cardType: z.enum(["WORD", "PHRASE", "SENTENCE"]).optional(),
  hidden: z.boolean().optional(),
  meanings: z.array(restCardMeaningSchema).optional(),
});

type CardMeaningInput = {
  partOfSpeech: string | null;
  definition: string;
  examples: Array<{ example: string; translation?: string | null }>;
};

export function serializeCardMeanings(meanings: readonly CardMeaningInput[]) {
  return meanings.map((m) => ({
    partOfSpeech: m.partOfSpeech,
    definition: m.definition,
    examples: (m.examples ?? []).map((e) => ({
      example: e.example,
      translation: e.translation,
    })),
  }));
}
