import { z } from "zod";

export const cardTypeSchema = z.enum(["WORD", "PHRASE", "SENTENCE"]);
export type CardType = z.infer<typeof cardTypeSchema>;

export const cardExampleSchema = z.object({
  example: z.string(),
  translation: z.string().nullable(),
});

export const cardMeaningSchema = z.object({
  partOfSpeech: z.string().nullable(),
  definition: z.string(),
  examples: z.array(cardExampleSchema),
});

export const cardSchema = z.object({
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

export const cardListSchema = z.array(cardSchema);
export const cardHashSchema = z.object({
  total: z.number(),
  lastModified: z.string(),
});

export type CardExample = z.infer<typeof cardExampleSchema>;
export type CardMeaning = z.infer<typeof cardMeaningSchema>;
export type Card = z.infer<typeof cardSchema>;

/** UI-only identifiers keep React keys stable while editing. */
export type ExampleWithId = CardExample & { id: string };
export type MeaningWithId = Omit<CardMeaning, "examples"> & {
  id: string;
  examples: ExampleWithId[];
};
