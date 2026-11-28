import z from "zod";
import { generateValidator } from "@/modules/languages/validate";
import type { ActionResult } from "@/modules/languages/action-result";
import { positiveId, paginationSchema } from "@/modules/languages/validation";
import type {
  RepoOutputCard,
  CardMeaning,
  CardExample,
  CardType,
} from "./card-repository-dto";

export type ActionOutputCard = RepoOutputCard;
export type { CardMeaning, CardExample, CardType };

const CardExampleSchema = z.object({
  example: z.string(),
  translation: z.string().optional().nullable(),
});

const CardMeaningSchema = z.object({
  partOfSpeech: z.string().nullable(),
  definition: z.string(),
  examples: z.array(CardExampleSchema),
});

const schemaActionInputCreateCard = z.object({
  deckId: positiveId,
  word: z.string().min(1),
  ipa: z.string().optional().nullable(),
  queryLang: z.string().min(1),
  cardType: z.enum(["WORD", "PHRASE", "SENTENCE"]),
  meanings: z.array(CardMeaningSchema).min(1),
});
export const validateActionInputCreateCard = generateValidator(
  schemaActionInputCreateCard,
);

const schemaActionInputUpdateCard = z.object({
  cardId: positiveId,
  word: z.string().min(1).optional(),
  ipa: z.string().optional().nullable(),
  meanings: z.array(CardMeaningSchema).min(1).optional(),
  hidden: z.boolean().optional(),
});
export const validateActionInputUpdateCard = generateValidator(
  schemaActionInputUpdateCard,
);

const schemaActionInputDeleteCard = z.object({
  cardId: positiveId,
});
export const validateActionInputDeleteCard = generateValidator(
  schemaActionInputDeleteCard,
);

const schemaActionInputGetCardsByDeckId = z.object({
  deckId: positiveId,
  ...paginationSchema.shape,
  includeHidden: z.boolean().optional(),
});
export const validateActionInputGetCardsByDeckId = generateValidator(
  schemaActionInputGetCardsByDeckId,
);

const schemaActionInputCheckCardExistsByWord = z.object({
  deckId: positiveId,
  word: z.string().min(1),
});
export const validateActionInputCheckCardExistsByWord = generateValidator(
  schemaActionInputCheckCardExistsByWord,
);

export type ActionOutputGetCardByWord = ActionResult<ActionOutputCard>;

const schemaActionInputGetCardCount = z.object({
  deckId: positiveId,
  includeHidden: z.boolean().optional(),
});
export const validateActionInputGetCardCount = generateValidator(
  schemaActionInputGetCardCount,
);

const schemaActionInputReorderCards = z.object({
  deckId: positiveId,
  cardIds: z.array(positiveId).min(1),
});
export const validateActionInputReorderCards = generateValidator(
  schemaActionInputReorderCards,
);
