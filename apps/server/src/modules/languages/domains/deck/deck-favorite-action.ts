import { getCurrentUserId } from "@/modules/languages/context";
import {
  withActionErrorHandling,
  requireActionUser,
} from "@/modules/languages/action-result";
import { logActivity } from "@/modules/languages/activity";
import { ACTIVITY_ACTIONS } from "@/modules/languages/domains/activity/activity-constants";
import { mapVisibility } from "./deck-helpers";
import {
  type ActionInputToggleDeckFavorite,
  type ActionInputCheckDeckFavorite,
  type ActionInputCheckDeckFavorites,
  type ActionOutputToggleDeckFavorite,
  type ActionOutputCheckDeckFavorite,
  type ActionOutputCheckDeckFavorites,
  type ActionOutputGetUserFavoriteDecks,
  validateActionInputToggleDeckFavorite,
  validateActionInputCheckDeckFavorite,
  validateActionInputCheckDeckFavorites,
} from "./deck-action-dto";
import {
  serviceToggleDeckFavorite,
  serviceCheckDeckFavorite,
  serviceCheckDeckFavorites,
  serviceGetUserFavoriteDecks,
} from "./deck-service";

export async function actionToggleDeckFavorite(
  input: ActionInputToggleDeckFavorite,
): Promise<ActionOutputToggleDeckFavorite> {
  return withActionErrorHandling(async () => {
    const userId = await requireActionUser();
    if (typeof userId !== "string") return userId;

    const validatedInput = validateActionInputToggleDeckFavorite(input);
    const result = await serviceToggleDeckFavorite({
      deckId: validatedInput.deckId,
      userId,
    });

    if (result.success) {
      await logActivity({
        userId,
        action: ACTIVITY_ACTIONS.DECK.FAVORITE_TOGGLE,
        entityType: "deck",
        entityId: validatedInput.deckId,
      });
    }

    return result;
  }, "Failed to toggle deck favorite");
}

export async function actionCheckDeckFavorite(
  input: ActionInputCheckDeckFavorite,
): Promise<ActionOutputCheckDeckFavorite> {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) {
      return {
        success: true,
        message: "Not logged in",
        data: { isFavorited: false, favoriteCount: 0 },
      };
    }

    const validatedInput = validateActionInputCheckDeckFavorite(input);
    const result = await serviceCheckDeckFavorite({
      deckId: validatedInput.deckId,
      userId,
    });

    return result;
  }, "Failed to check deck favorite");
}

export async function actionCheckDeckFavorites(
  input: ActionInputCheckDeckFavorites,
): Promise<ActionOutputCheckDeckFavorites> {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) {
      return {
        success: true,
        message: "Not logged in",
        data: {},
      };
    }

    const validatedInput = validateActionInputCheckDeckFavorites(input);
    const result = await serviceCheckDeckFavorites({
      deckIds: validatedInput.deckIds,
      userId,
    });

    return result;
  }, "Failed to check deck favorites batch");
}

export async function actionGetUserFavoriteDecks(): Promise<ActionOutputGetUserFavoriteDecks> {
  return withActionErrorHandling(async () => {
    const userId = await requireActionUser();
    if (typeof userId !== "string") return userId;

    const result = await serviceGetUserFavoriteDecks(userId);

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
  }, "Failed to get user favorite decks");
}
