"use server";

import { getCurrentUserId } from "@/modules/shared/action-utils";
import { repoGetCardHash } from "./card-repository";
import { repoIsDeckPublic } from "@/modules/deck/deck-repository";
import { UNAUTHORIZED_RESULT, withActionErrorHandling } from "@/lib/action-result";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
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
import type { ActionOutputCard, ActionOutputGetCardByWord } from "./card-action-dto";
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
  return {
    id: card.id,
    deckId: card.deckId,
    word: card.word,
    ipa: card.ipa,
    queryLang: card.queryLang,
    cardType: card.cardType,
    meanings: card.meanings,
    hidden: card.hidden,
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
  return repoIsDeckPublic(deckId);
}

export async function actionCreateCard(input: unknown) {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;
    const validated = validateActionInputCreateCard(input);
    const isOwner = await checkDeckOwnership(validated.deckId);
    if (!isOwner) {
      return { success: false, message: "You do not have permission to add cards to this deck" };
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
      return { success: false, message: "You do not have permission to update this card" };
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
      return { success: false, message: "You do not have permission to delete this card" };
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
      return { success: false, message: "You do not have permission to view cards in this deck" };
    }
    const cards = await serviceGetCardsByDeckId(validated);
    return {
      success: true,
      message: "Cards fetched successfully",
      data: cards.map(mapCardToOutput),
    };
  }, "Failed to get cards");
}

export async function actionGetCardByWord(input: unknown): Promise<ActionOutputGetCardByWord> {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;
    const validated = validateActionInputCheckCardExistsByWord(input);
    const isOwner = await checkDeckOwnership(validated.deckId);
    if (!isOwner) {
      return { success: false, message: "You do not have permission to check this deck" };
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
      return { success: false, message: "You do not have permission to view cards in this deck" };
    }
    const hash = await repoGetCardHash(validated.deckId, validated.includeHidden ?? false);
    return { success: true, message: "Hash fetched", data: hash };
  }, "Failed to get card hash");
}

export async function actionReorderCards(
  input: unknown
): Promise<{ success: boolean; message: string }> {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;
    const validated = validateActionInputReorderCards(input);
    const isOwner = await checkDeckOwnership(validated.deckId);
    if (!isOwner) {
      return {
        success: false,
        message: "You do not have permission to reorder cards in this deck",
      };
    }
    const result = await serviceReorderCards(validated.deckId, validated.cardIds);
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
