import { z } from "zod";

const deckVisibilitySchema = z.enum(["PUBLIC", "PRIVATE"]);

export const deckSchema = z.object({
  id: z.number(),
  name: z.string(),
  desc: z.string().optional().default(""),
  userId: z.string(),
  visibility: deckVisibilitySchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  cardCount: z.number().optional(),
});

const publicDeckSchema = deckSchema.extend({
  isFavorited: z.boolean(),
  userName: z.string().nullish(),
  userUsername: z.string().nullish(),
  favoriteCount: z.number(),
});

const favoriteDeckSchema = publicDeckSchema.extend({
  favoritedAt: z.string(),
});

export const favoriteStateSchema = z.object({
  isFavorited: z.boolean(),
  favoriteCount: z.number(),
});

export const deckListSchema = z.array(deckSchema);
export const publicDeckListSchema = z.array(publicDeckSchema);
export const favoriteDeckListSchema = z.array(favoriteDeckSchema);

export type Deck = z.infer<typeof deckSchema>;
export type PublicDeck = z.infer<typeof publicDeckSchema>;
export type FavoriteDeck = z.infer<typeof favoriteDeckSchema>;
