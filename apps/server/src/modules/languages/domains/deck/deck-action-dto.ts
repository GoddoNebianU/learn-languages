import { generateValidator } from "@/modules/languages/validate";
import z from "zod";
import type { ActionResult } from "@/modules/languages/action-result";
import {
  visibilitySchema,
  positiveId,
  paginationSchema,
} from "@/modules/languages/validation";

const schemaActionInputCreateDeck = z.object({
  name: z.string().min(1).max(100),
  desc: z.string().max(500).optional(),
  visibility: visibilitySchema.optional(),
});
export type ActionInputCreateDeck = z.infer<typeof schemaActionInputCreateDeck>;
export const validateActionInputCreateDeck = generateValidator(
  schemaActionInputCreateDeck,
);

const schemaActionInputUpdateDeck = z.object({
  deckId: positiveId,
  name: z.string().min(1).max(100).optional(),
  desc: z.string().max(500).optional(),
  visibility: visibilitySchema.optional(),
});
export type ActionInputUpdateDeck = z.infer<typeof schemaActionInputUpdateDeck>;
export const validateActionInputUpdateDeck = generateValidator(
  schemaActionInputUpdateDeck,
);

const schemaActionInputDeleteDeck = z.object({
  deckId: positiveId,
});
export type ActionInputDeleteDeck = z.infer<typeof schemaActionInputDeleteDeck>;
export const validateActionInputDeleteDeck = generateValidator(
  schemaActionInputDeleteDeck,
);

const schemaActionInputGetDeckById = z.object({
  deckId: positiveId,
});
export type ActionInputGetDeckById = z.infer<
  typeof schemaActionInputGetDeckById
>;
export const validateActionInputGetDeckById = generateValidator(
  schemaActionInputGetDeckById,
);

const schemaActionInputGetPublicDecks = paginationSchema;
export type ActionInputGetPublicDecks = z.infer<
  typeof schemaActionInputGetPublicDecks
>;
export const validateActionInputGetPublicDecks = generateValidator(
  schemaActionInputGetPublicDecks,
);

export type ActionOutputDeck = {
  id: number;
  name: string;
  desc: string;
  userId: string;
  visibility: "PRIVATE" | "PUBLIC";
  createdAt: Date;
  updatedAt: Date;
  cardCount?: number;
};

export type ActionOutputPublicDeck = ActionOutputDeck & {
  userName: string | null;
  userUsername: string | null;
  favoriteCount: number;
};

export type ActionOutputCreateDeck = {
  success: boolean;
  message: string;
  deckId?: number;
};

export type ActionOutputUpdateDeck = ActionResult;

export type ActionOutputDeleteDeck = ActionResult;

export type ActionOutputGetDeckById = ActionResult<ActionOutputDeck>;

const schemaActionInputGetDecksByUserId = z.object({
  userId: z.string(),
});
export type ActionInputGetDecksByUserId = z.infer<
  typeof schemaActionInputGetDecksByUserId
>;
export const validateActionInputGetDecksByUserId = generateValidator(
  schemaActionInputGetDecksByUserId,
);

export type ActionOutputGetDecksByUserId = ActionResult<ActionOutputDeck[]>;

export type ActionOutputGetPublicDecks = ActionResult<ActionOutputPublicDeck[]>;

const schemaActionInputSearchPublicDecks = z.object({
  query: z.string().min(1),
  ...paginationSchema.shape,
});
export type ActionInputSearchPublicDecks = z.infer<
  typeof schemaActionInputSearchPublicDecks
>;
export const validateActionInputSearchPublicDecks = generateValidator(
  schemaActionInputSearchPublicDecks,
);

const schemaActionInputGetPublicDeckById = z.object({
  deckId: positiveId,
});
export type ActionInputGetPublicDeckById = z.infer<
  typeof schemaActionInputGetPublicDeckById
>;
export const validateActionInputGetPublicDeckById = generateValidator(
  schemaActionInputGetPublicDeckById,
);

const schemaActionInputToggleDeckFavorite = z.object({
  deckId: positiveId,
});
export type ActionInputToggleDeckFavorite = z.infer<
  typeof schemaActionInputToggleDeckFavorite
>;
export const validateActionInputToggleDeckFavorite = generateValidator(
  schemaActionInputToggleDeckFavorite,
);

const schemaActionInputCheckDeckFavorite = z.object({
  deckId: positiveId,
});
export type ActionInputCheckDeckFavorite = z.infer<
  typeof schemaActionInputCheckDeckFavorite
>;
export const validateActionInputCheckDeckFavorite = generateValidator(
  schemaActionInputCheckDeckFavorite,
);

const schemaActionInputCheckDeckFavorites = z.object({
  deckIds: z.array(positiveId).min(1),
});
export type ActionInputCheckDeckFavorites = z.infer<
  typeof schemaActionInputCheckDeckFavorites
>;
export const validateActionInputCheckDeckFavorites = generateValidator(
  schemaActionInputCheckDeckFavorites,
);

type ActionOutputDeckFavorite = {
  isFavorited: boolean;
  favoriteCount: number;
};

export type ActionOutputSearchPublicDecks = ActionResult<
  ActionOutputPublicDeck[]
>;

export type ActionOutputGetPublicDeckById =
  ActionResult<ActionOutputPublicDeck>;

export type ActionOutputToggleDeckFavorite =
  ActionResult<ActionOutputDeckFavorite>;

export type ActionOutputCheckDeckFavorite =
  ActionResult<ActionOutputDeckFavorite>;

export type ActionOutputCheckDeckFavorites = ActionResult<
  Record<number, ActionOutputDeckFavorite>
>;

export type ActionOutputUserFavoriteDeck = ActionOutputPublicDeck & {
  favoritedAt: Date;
};

export type ActionOutputGetUserFavoriteDecks = ActionResult<
  ActionOutputUserFavoriteDeck[]
>;

const schemaActionInputReorderDecks = z.object({
  deckIds: z.array(positiveId).min(1),
});
export const validateActionInputReorderDecks = generateValidator(
  schemaActionInputReorderDecks,
);
