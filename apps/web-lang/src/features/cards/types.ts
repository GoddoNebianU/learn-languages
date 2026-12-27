import { z } from "zod";

export const cardTypeSchema = z.enum(["WORD", "PHRASE", "SENTENCE"]);
export type CardType = z.infer<typeof cardTypeSchema>;

const cardExampleSchema = z.object({
  example: z.string(),
  translation: z.string().nullable(),
});

const cardMeaningSchema = z.object({
  partOfSpeech: z.string().nullable(),
  definition: z.string(),
  examples: z.array(cardExampleSchema),
});

const cardSchema = z.object({
  id: z.number(),
  deckId: z.number(),
  word: z.string(),
  ipa: z.string().nullish(),
  queryLang: z.string(),
  cardType: cardTypeSchema,
  meanings: z.array(cardMeaningSchema),
  hidden: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const cardPageSchema = z.object({
  cards: z.array(cardSchema),
  total: z.number().int().nonnegative().optional(),
});
type CardExample = z.infer<typeof cardExampleSchema>;
export type CardMeaning = z.infer<typeof cardMeaningSchema>;
export type Card = z.infer<typeof cardSchema>;

/** UI-only identifiers keep React keys stable while editing. */
type ExampleWithId = CardExample & { id: string };
export type MeaningWithId = Omit<CardMeaning, "examples"> & {
  id: string;
  examples: ExampleWithId[];
};
