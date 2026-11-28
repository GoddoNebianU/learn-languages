import { getCurrentUserId } from "@/modules/languages/context";
import { repoGetCardHash } from "./card-repository";
import { serviceIsDeckPublic } from "@/modules/languages/domains/deck/deck-service";
import {
  forbiddenResult,
  withActionErrorHandling,
  requireActionUser,
} from "@/modules/languages/action-result";
import { logActivity } from "@/modules/languages/activity";
import { ACTIVITY_ACTIONS } from "@/modules/languages/domains/activity/activity-constants";
import {
  serviceCreateCard,
  serviceUpdateCard,
  serviceDeleteCard,
  serviceGetCardById,
  serviceGetCardsByDeckId,
  serviceCheckDeckOwnership,
  serviceGetCardByWord,
  serviceReorderCards,
} from "./card-service";
import type {
  ActionOutputCard,
  ActionOutputGetCardByWord,
} from "./card-action-dto";
import { serializeCard } from "./card-serializer";
import type { RepoOutputCard } from "./card-repository-dto";
import {
  validateActionInputCreateCard,
  validateActionInputUpdateCard,
  validateActionInputDeleteCard,
  validateActionInputGetCardsByDeckId,
  validateActionInputCheckCardExistsByWord,
  validateActionInputGetCardCount,
  validateActionInputReorderCards,
} from "./card-action-dto";

function mapCardToOutput(card: RepoOutputCard): ActionOutputCard {
  const serialized = serializeCard(card);
  return {
    id: serialized.id,
    deckId: serialized.deckId,
    word: serialized.word,
    ipa: serialized.ipa,
    queryLang: serialized.queryLang,
    cardType: serialized.cardType,
    meanings: serialized.meanings,
    hidden: serialized.hidden,
    createdAt: card.createdAt,
    updatedAt: card.updatedAt,
  };
}

async function checkDeckOwnership(deckId: number): Promise<boolean> {
  const userId = await getCurrentUserId();
  if (!userId) return false;
  return serviceCheckDeckOwnership({ deckId, userId });
}

async function checkDeckAccess(deckId: number): Promise<boolean> {
  const userId = await getCurrentUserId();
  if (userId) {
    const isOwner = await serviceCheckDeckOwnership({ deckId, userId });
    if (isOwner) return true;
  }
  return serviceIsDeckPublic(deckId);
}

export async function actionCreateCard(input: unknown) {
  return withActionErrorHandling(async () => {
    const userId = await requireActionUser();
    if (typeof userId !== "string") return userId;
    const validated = validateActionInputCreateCard(input);
    const isOwner = await checkDeckOwnership(validated.deckId);
    if (!isOwner) {
      return forbiddenResult("add cards to this deck");
    }
    const result = await serviceCreateCard(validated);
    if (result.success) {
      await logActivity({
        userId,
        action: ACTIVITY_ACTIONS.CARD.CREATE,
        entityType: "card",
        entityId: result.cardId,
      });
    }
    return result;
  }, "Failed to create card");
}

export async function actionUpdateCard(input: unknown) {
  return withActionErrorHandling(async () => {
    const validated = validateActionInputUpdateCard(input);
    const card = await serviceGetCardById(validated.cardId);
    if (!card) {
      return { success: false, message: "Card not found" };
    }
    const isOwner = await checkDeckOwnership(card.deckId);
    if (!isOwner) {
      return forbiddenResult("update this card");
    }
    const result = await serviceUpdateCard(validated);
    if (result.success) {
      await logActivity({
        userId: await getCurrentUserId(),
        action: ACTIVITY_ACTIONS.CARD.UPDATE,
        entityType: "card",
        entityId: validated.cardId,
      });
    }
    return result;
  }, "Failed to update card");
}

export async function actionDeleteCard(input: unknown) {
  return withActionErrorHandling(async () => {
    const validated = validateActionInputDeleteCard(input);
    const card = await serviceGetCardById(validated.cardId);
    if (!card) {
      return { success: false, message: "Card not found" };
    }
    const isOwner = await checkDeckOwnership(card.deckId);
    if (!isOwner) {
      return forbiddenResult("delete this card");
    }
    const result = await serviceDeleteCard(validated);
    if (result.success) {
      await logActivity({
        userId: await getCurrentUserId(),
        action: ACTIVITY_ACTIONS.CARD.DELETE,
        entityType: "card",
        entityId: validated.cardId,
      });
    }
    return result;
  }, "Failed to delete card");
}

// @public
export async function actionGetCardsByDeckId(input: unknown) {
  return withActionErrorHandling(async () => {
    const validated = validateActionInputGetCardsByDeckId(input);
    const hasAccess = await checkDeckAccess(validated.deckId);
    if (!hasAccess) {
      return forbiddenResult("view cards in this deck");
    }
    const cards = await serviceGetCardsByDeckId(validated);
    return {
      success: true,
      message: "Cards fetched successfully",
      data: cards.map(mapCardToOutput),
    };
  }, "Failed to get cards");
}

export async function actionGetCardByWord(
  input: unknown,
): Promise<ActionOutputGetCardByWord> {
  return withActionErrorHandling(async () => {
    const userId = await requireActionUser();
    if (typeof userId !== "string") return userId;
    const validated = validateActionInputCheckCardExistsByWord(input);
    const isOwner = await checkDeckOwnership(validated.deckId);
    if (!isOwner) {
      return forbiddenResult("check this deck");
    }
    const card = await serviceGetCardByWord({
      deckId: validated.deckId,
      word: validated.word,
    });
    if (!card) {
      return { success: true, message: "Card not found", data: undefined };
    }
    return {
      success: true,
      message: "Card found",
      data: mapCardToOutput(card),
    };
  }, "Failed to get card by word");
}

// @public
export async function actionGetCardHash(input: unknown): Promise<{
  success: boolean;
  message: string;
  data?: { total: number; lastModified: string };
}> {
  return withActionErrorHandling(async () => {
    const validated = validateActionInputGetCardCount(input);
    const hasAccess = await checkDeckAccess(validated.deckId);
    if (!hasAccess) {
      return forbiddenResult("view cards in this deck");
    }
    const hash = await repoGetCardHash(
      validated.deckId,
      validated.includeHidden ?? false,
    );
    return { success: true, message: "Hash fetched", data: hash };
  }, "Failed to get card hash");
}

export async function actionReorderCards(
  input: unknown,
): Promise<{ success: boolean; message: string }> {
  return withActionErrorHandling(async () => {
    const userId = await requireActionUser();
    if (typeof userId !== "string") return userId;
    const validated = validateActionInputReorderCards(input);
    const isOwner = await checkDeckOwnership(validated.deckId);
    if (!isOwner) {
      return forbiddenResult("reorder cards in this deck");
    }
    const result = await serviceReorderCards(
      validated.deckId,
      validated.cardIds,
    );
    if (result.success) {
      await logActivity({
        userId,
        action: ACTIVITY_ACTIONS.CARD.REORDER,
        entityType: "deck",
        entityId: validated.deckId,
        metadata: { count: validated.cardIds.length },
      });
    }
    return result;
  }, "Failed to reorder cards");
}
