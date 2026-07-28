"use server";

import { getCurrentUserId } from "@/modules/shared/action-utils";
import { UNAUTHORIZED_RESULT, withActionErrorHandling } from "@/lib/action-result";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import { mapVisibility, mapVisibilityToService } from "./deck-helpers";
import {
  ActionInputCreateDeck,
  ActionInputUpdateDeck,
  ActionInputDeleteDeck,
  ActionInputGetDeckById,
  ActionInputGetDecksByUserId,
  ActionInputGetPublicDecks,
  ActionInputSearchPublicDecks,
  ActionInputGetPublicDeckById,
  ActionOutputCreateDeck,
  ActionOutputUpdateDeck,
  ActionOutputDeleteDeck,
  ActionOutputGetDeckById,
  ActionOutputGetDecksByUserId,
  ActionOutputGetPublicDecks,
  ActionOutputDeck,
  ActionOutputPublicDeck,
  ActionOutputSearchPublicDecks,
  ActionOutputGetPublicDeckById,
  validateActionInputCreateDeck,
  validateActionInputUpdateDeck,
  validateActionInputDeleteDeck,
  validateActionInputGetDeckById,
  validateActionInputGetDecksByUserId,
  validateActionInputGetPublicDecks,
  validateActionInputSearchPublicDecks,
  validateActionInputGetPublicDeckById,
  validateActionInputReorderDecks,
} from "./deck-action-dto";
import {
  serviceCreateDeck,
  serviceUpdateDeck,
  serviceDeleteDeck,
  serviceGetDeckById,
  serviceGetDecksByUserId,
  serviceGetPublicDecks,
  serviceCheckOwnership,
  serviceSearchPublicDecks,
  serviceGetPublicDeckById,
  serviceReorderDecks,
} from "./deck-service";

async function checkDeckOwnership(deckId: number): Promise<boolean> {
  const userId = await getCurrentUserId();
  if (!userId) return false;
  return serviceCheckOwnership({ deckId, userId });
}

export async function actionCreateDeck(
  input: ActionInputCreateDeck
): Promise<ActionOutputCreateDeck> {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) {
      return UNAUTHORIZED_RESULT;
    }

    const validatedInput = validateActionInputCreateDeck(input);
    const result = await serviceCreateDeck({
      name: validatedInput.name,
      desc: validatedInput.desc,
      userId,
      visibility: mapVisibilityToService(validatedInput.visibility),
    });

    if (result.success) {
      await logActivity({
        userId,
        action: ACTIVITY_ACTIONS.DECK.CREATE,
        entityType: "deck",
        entityId: result.deckId,
      });
    }

    return result;
  }, "Failed to create deck");
}

export async function actionUpdateDeck(
  input: ActionInputUpdateDeck
): Promise<ActionOutputUpdateDeck> {
  return withActionErrorHandling(async () => {
    const validatedInput = validateActionInputUpdateDeck(input);

    const isOwner = await checkDeckOwnership(validatedInput.deckId);
    if (!isOwner) {
      return { success: false, message: "You do not have permission to update this deck" };
    }

    const result = await serviceUpdateDeck({
      deckId: validatedInput.deckId,
      name: validatedInput.name,
      desc: validatedInput.desc,
      visibility: mapVisibilityToService(validatedInput.visibility),
    });

    if (result.success) {
      await logActivity({
        userId: await getCurrentUserId(),
        action: ACTIVITY_ACTIONS.DECK.UPDATE,
        entityType: "deck",
        entityId: validatedInput.deckId,
      });
    }

    return result;
  }, "Failed to update deck");
}

export async function actionDeleteDeck(
  input: ActionInputDeleteDeck
): Promise<ActionOutputDeleteDeck> {
  return withActionErrorHandling(async () => {
    const validatedInput = validateActionInputDeleteDeck(input);

    const isOwner = await checkDeckOwnership(validatedInput.deckId);
    if (!isOwner) {
      return { success: false, message: "You do not have permission to delete this deck" };
    }

    const result = await serviceDeleteDeck({ deckId: validatedInput.deckId });

    if (result.success) {
      await logActivity({
        userId: await getCurrentUserId(),
        action: ACTIVITY_ACTIONS.DECK.DELETE,
        entityType: "deck",
        entityId: validatedInput.deckId,
      });
    }

    return result;
  }, "Failed to delete deck");
}

export async function actionGetDeckById(
  input: ActionInputGetDeckById
): Promise<ActionOutputGetDeckById> {
  return withActionErrorHandling(async () => {
    const validatedInput = validateActionInputGetDeckById(input);
    const result = await serviceGetDeckById({ deckId: validatedInput.deckId });

    if (!result.success || !result.data) {
      return { success: false, message: result.message };
    }

    if (result.data.visibility === "PRIVATE") {
      const userId = await getCurrentUserId();
      if (!userId || userId !== result.data.userId) {
        return { success: false, message: "You do not have permission to view this deck" };
      }
    }

    return {
      success: true,
      message: result.message,
      data: {
        ...result.data,
        visibility: mapVisibility(result.data.visibility),
      },
    };
  }, "Failed to get deck");
}

export async function actionGetDecksByUserId(
  input: ActionInputGetDecksByUserId
): Promise<ActionOutputGetDecksByUserId> {
  return withActionErrorHandling(async () => {
    const validatedInput = validateActionInputGetDecksByUserId(input);
    const { userId } = validatedInput;

    const result = await serviceGetDecksByUserId({ userId });

    if (!result.success || !result.data) {
      return { success: false, message: result.message };
    }

    const currentUserId = await getCurrentUserId();
    const isSelf = currentUserId === userId;

    const decks = isSelf
      ? result.data
      : result.data.filter((deck) => deck.visibility !== "PRIVATE");

    return {
      success: true,
      message: result.message,
      data: decks.map((deck) => ({
        ...deck,
        visibility: mapVisibility(deck.visibility),
      })),
    };
  }, "Failed to get decks");
}

export async function actionGetMyDecks(): Promise<ActionOutputGetDecksByUserId> {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;
    return actionGetDecksByUserId({ userId });
  }, "Failed to get my decks");
}

// @public
export async function actionGetPublicDecks(
  input: ActionInputGetPublicDecks = {}
): Promise<ActionOutputGetPublicDecks> {
  return withActionErrorHandling(async () => {
    const validatedInput = validateActionInputGetPublicDecks(input);
    const result = await serviceGetPublicDecks(validatedInput);

    if (!result.success || !result.data) {
      return { success: false, message: result.message };
    }

    return {
      success: true,
      message: result.message,
      data: result.data.map((deck) => ({
        ...deck,
        visibility: mapVisibility(deck.visibility),
      })),
    };
  }, "Failed to get public decks");
}

// @public
export async function actionGetPublicDeckById(
  input: ActionInputGetPublicDeckById
): Promise<ActionOutputGetPublicDeckById> {
  return withActionErrorHandling(async () => {
    const validatedInput = validateActionInputGetPublicDeckById(input);
    const result = await serviceGetPublicDeckById(validatedInput);

    if (!result.success || !result.data) {
      return { success: false, message: result.message };
    }

    return {
      success: true,
      message: result.message,
      data: {
        ...result.data,
        visibility: mapVisibility(result.data.visibility),
      },
    };
  }, "Failed to get public deck");
}

// @public
export async function actionSearchPublicDecks(
  input: ActionInputSearchPublicDecks
): Promise<ActionOutputSearchPublicDecks> {
  return withActionErrorHandling(async () => {
    const validatedInput = validateActionInputSearchPublicDecks(input);
    const result = await serviceSearchPublicDecks(validatedInput);

    if (!result.success || !result.data) {
      return { success: false, message: result.message };
    }

    return {
      success: true,
      message: result.message,
      data: result.data.map((deck) => ({
        ...deck,
        visibility: mapVisibility(deck.visibility),
      })),
    };
  }, "Failed to search public decks");
}

export async function actionReorderDecks(
  input: unknown
): Promise<{ success: boolean; message: string }> {
  return withActionErrorHandling(
    async () => {
      const userId = await getCurrentUserId();
      if (!userId) {
        return UNAUTHORIZED_RESULT;
      }
      const validated = validateActionInputReorderDecks(input);
      const result = await serviceGetDecksByUserId({ userId });
      if (!result.success || !result.data) {
        return { success: false, message: "Failed to verify deck ownership" };
      }
      const userDeckIds = new Set(result.data.map((d) => d.id));
      if (!validated.deckIds.every((id) => userDeckIds.has(id))) {
        return { success: false, message: "Some decks do not belong to you" };
      }
      const reorderResult = await serviceReorderDecks({ userId, deckIds: validated.deckIds });
      if (reorderResult.success) {
        await logActivity({
          userId,
          action: ACTIVITY_ACTIONS.DECK.REORDER,
          entityType: "deck",
          metadata: { count: validated.deckIds.length },
        });
      }
      return reorderResult;
    },
    "Failed to reorder decks",
    "Failed to reorder decks"
  );
}
