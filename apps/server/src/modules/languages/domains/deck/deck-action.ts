import { z } from "zod";
import { getDb } from "@/db";
import { getCurrentUserId } from "../../context";
import { forbiddenResult, requireActionUser } from "../../action-result";
import { logActivity } from "../../activity";
import { ACTIVITY_ACTIONS } from "../activity/activity-constants";
import { validate, positiveId, paginationSchema } from "../../validate";
import {
  deckSchema,
  createDeck,
  updateDeck,
  deleteDeck,
  listDecks,
  getDeck,
  serviceCheckOwnership,
} from "./deck-service";

const idSchema = z.object({ deckId: positiveId });
const updateSchema = deckSchema.partial().extend(idSchema.shape);
const searchSchema = paginationSchema.extend({
  query: z.string().trim().max(100).optional(),
});
const orderSchema = z.object({ deckIds: z.array(positiveId).min(1).max(500) });
const actions = ACTIVITY_ACTIONS.DECK;
function ok<T>(data: T) {
  return { success: true, message: "OK", data };
}
function record(userId: string, action: string, entityId: number) {
  return logActivity({ userId, action, entityType: "deck", entityId });
}

export async function actionCreateDeck(input: unknown) {
  const userId = requireActionUser();
  const { id } = await createDeck(userId, validate(input, deckSchema));
  await record(userId, actions.CREATE, id);
  return ok({ deckId: id });
}

export async function actionUpdateDeck(input: unknown) {
  const userId = requireActionUser();
  const { deckId, ...data } = validate(input, updateSchema);
  if (!(await serviceCheckOwnership({ deckId, userId })))
    return forbiddenResult("update this deck");
  await updateDeck(deckId, userId, data);
  await record(userId, actions.UPDATE, deckId);
  return ok(undefined);
}

export async function actionDeleteDeck(input: unknown) {
  const userId = requireActionUser();
  const { deckId } = validate(input, idSchema);
  if (!(await serviceCheckOwnership({ deckId, userId })))
    return forbiddenResult("delete this deck");
  await deleteDeck(deckId, userId);
  await record(userId, actions.DELETE, deckId);
  return ok(undefined);
}

export async function actionGetDeckById(input: unknown) {
  const { deckId } = validate(input, idSchema);
  const deck = await getDeck(deckId);
  if (!deck) return { success: false, message: "Deck not found" };
  if (deck.visibility === "PRIVATE" && deck.userId !== getCurrentUserId())
    return forbiddenResult("view this deck");
  return ok(deck);
}

export async function actionGetDecksByUserId(input: unknown) {
  const { userId } = validate(input, z.object({ userId: z.string().min(1) }));
  return ok(await listDecks(userId, getCurrentUserId()));
}

export async function actionGetMyDecks() {
  const userId = requireActionUser();
  return ok(await listDecks(userId, userId));
}

export async function actionReorderDecks(input: unknown) {
  const userId = requireActionUser();
  const { deckIds } = validate(input, orderSchema);
  const owned = await getDb().deck.count({
    where: { id: { in: deckIds }, userId },
  });
  if (owned !== deckIds.length) return forbiddenResult("reorder these decks");
  await getDb().$transaction(
    deckIds.map((id, sortOrder) =>
      getDb().deck.update({ where: { id, userId }, data: { sortOrder } }),
    ),
  );
  await logActivity({
    userId,
    action: actions.REORDER,
    entityType: "deck",
    metadata: { count: deckIds.length },
  });
  return ok(undefined);
}

const publicInclude = {
  user: { select: { name: true, username: true } },
  _count: { select: { cards: { where: { hidden: false } }, favorites: true } },
};
function publicDeck<
  T extends {
    user: { name: string; username: string | null };
    _count: { cards: number; favorites: number };
    sortOrder: number;
  },
>({ user, _count, sortOrder: _, ...deck }: T) {
  return {
    ...deck,
    userName: user.name,
    userUsername: user.username,
    cardCount: _count.cards,
    favoriteCount: _count.favorites,
  };
}

export async function actionGetPublicDecks(input: unknown) {
  const { query, limit = 50, offset } = validate(input, searchSchema);
  const userId = getCurrentUserId();
  const filter = { contains: query, mode: "insensitive" as const };
  const decks = await getDb().deck.findMany({
    where: {
      visibility: "PUBLIC",
      OR: query ? [{ name: filter }, { desc: filter }] : undefined,
    },
    include: {
      ...publicInclude,
      favorites: userId
        ? { where: { userId }, select: { deckId: true } }
        : false,
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(limit, 500),
    skip: offset,
  });
  return ok(
    decks.map(({ favorites, ...deck }) => ({
      ...publicDeck(deck),
      isFavorited: Boolean(favorites?.length),
    })),
  );
}

export async function actionGetUserFavoriteDecks() {
  const userId = requireActionUser();
  const rows = await getDb().deckFavorite.findMany({
    where: { userId, deck: { visibility: "PUBLIC" } },
    include: { deck: { include: publicInclude } },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return ok(
    rows.map(({ deck, createdAt }) => ({
      ...publicDeck(deck),
      isFavorited: true,
      favoritedAt: createdAt,
    })),
  );
}

export async function actionToggleDeckFavorite(input: unknown) {
  const userId = requireActionUser();
  const { deckId } = validate(input, idSchema);
  const data = await getDb().$transaction(async (tx) => {
    const deck = await tx.deck.findUnique({
      where: { id: deckId, visibility: "PUBLIC" },
      select: { id: true },
    });
    if (!deck) return null;
    const { count } = await tx.deckFavorite.deleteMany({
      where: { userId, deckId },
    });
    if (!count) await tx.deckFavorite.create({ data: { userId, deckId } });
    return {
      isFavorited: !count,
      favoriteCount: await tx.deckFavorite.count({ where: { deckId } }),
    };
  });
  if (!data) return forbiddenResult("favorite this deck");
  await record(userId, actions.FAVORITE_TOGGLE, deckId);
  return ok(data);
}
