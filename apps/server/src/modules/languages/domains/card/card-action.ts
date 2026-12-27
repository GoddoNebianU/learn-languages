import { z } from "zod";
import { getDb } from "@/db";
import { positiveId, validate } from "../../validate";
import { getCurrentUserId } from "../../context";
import { forbiddenResult, requireActionUser } from "../../action-result";
import { logActivity } from "../../activity";
import { ACTIVITY_ACTIONS } from "../activity/activity-constants";
import { serviceCheckOwnership } from "../deck/deck-service";
import {
  cardSchema,
  editSchema,
  pageSchema,
  createCard,
  updateCard,
  cardByWord,
  listCards,
  ownsCard,
} from "./card-repository";

const actions = ACTIVITY_ACTIONS.CARD;
const add = cardSchema.extend({
  deckId: positiveId,
  meanings: cardSchema.shape.meanings.unwrap().min(1),
});
const edit = editSchema.extend({ cardId: positiveId });
const byWord = z.object({ deckId: positiveId, word: z.string().min(1) });
const order = z.object({
  deckId: positiveId,
  cardIds: z.array(positiveId).min(1),
});
function record(userId: string, action: string, entityId: number) {
  return logActivity({ userId, action, entityId, entityType: "card" });
}

export async function actionCreateCard(input: unknown) {
  const userId = requireActionUser();
  const { deckId, ...data } = validate(input, add);
  if (!(await serviceCheckOwnership({ deckId, userId })))
    return forbiddenResult("add cards to this deck");
  const { id } = await createCard(deckId, data);
  await record(userId, actions.CREATE, id);
  return { success: true, message: "Card created", data: { cardId: id } };
}

export async function actionUpdateCard(input: unknown) {
  const userId = requireActionUser();
  const { cardId, ...data } = validate(input, edit);
  if (!(await ownsCard(cardId, userId)))
    return forbiddenResult("update this card");
  await updateCard(cardId, data);
  await record(userId, actions.UPDATE, cardId);
  return { success: true, message: "Card updated" };
}

export async function actionDeleteCard(input: unknown) {
  const userId = requireActionUser();
  const { cardId } = validate(input, z.object({ cardId: positiveId }));
  const { count } = await getDb().card.deleteMany({
    where: { id: cardId, deck: { userId } },
  });
  if (!count) return forbiddenResult("delete this card");
  await record(userId, actions.DELETE, cardId);
  return { success: true, message: "Card deleted" };
}

export async function actionGetCardsByDeckId(input: unknown) {
  const page = validate(input, pageSchema);
  const { deckId, includeHidden, offset } = page;
  const deck = await getDb().deck.findUnique({
    where: { id: deckId },
    select: { userId: true, visibility: true },
  });
  if (
    !deck ||
    ((includeHidden || deck.visibility === "PRIVATE") &&
      deck.userId !== getCurrentUserId())
  )
    return forbiddenResult("view cards in this deck");
  const [cards, total] = await Promise.all([
    listCards(page),
    offset
      ? undefined
      : getDb().card.count({
          where: { deckId, hidden: includeHidden ? undefined : false },
        }),
  ]);
  return { success: true, message: "OK", data: { cards, total } };
}

export async function actionGetCardByWord(input: unknown) {
  const userId = requireActionUser();
  const { deckId, word } = validate(input, byWord);
  if (!(await serviceCheckOwnership({ deckId, userId })))
    return forbiddenResult("check this deck");
  return {
    success: true,
    message: "OK",
    data: (await cardByWord(deckId, word)) ?? undefined,
  };
}

export async function actionReorderCards(input: unknown) {
  const userId = requireActionUser();
  const { deckId, cardIds } = validate(input, order);
  if (!(await serviceCheckOwnership({ deckId, userId })))
    return forbiddenResult("reorder cards in this deck");
  await getDb().$transaction(
    cardIds.map((id, sortOrder) =>
      getDb().card.update({ where: { id, deckId }, data: { sortOrder } }),
    ),
  );
  await logActivity({
    userId,
    action: actions.REORDER,
    entityType: "deck",
    entityId: deckId,
    metadata: { count: cardIds.length },
  });
  return { success: true, message: "Cards reordered" };
}
