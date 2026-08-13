import type {
  RepoInputCreateCard,
  RepoInputUpdateCard,
  RepoInputDeleteCard,
  RepoInputGetCardsByDeckId,
  RepoInputGetRandomCard,
  RepoInputCheckCardExistsByWord,
  RepoOutputCard,
  RepoOutputCardStats,
} from "./card-repository-dto";
import type { ServiceInputCheckDeckOwnership } from "./card-service-dto";
import { serviceCheckOwnership as serviceCheckDeckOwner } from "@/modules/deck/deck-service";
import { createLogger } from "@/lib/logger";
import {
  repoCreateCard,
  repoUpdateCard,
  repoDeleteCard,
  repoGetCardById,
  repoGetCardsByDeckId,
  repoGetRandomCard,
  repoGetCardStats,
  repoCheckCardExistsByWord,
  repoGetCardByWord,
  repoReorderCards,
} from "./card-repository";

const log = createLogger("card-service");

export async function serviceCreateCard(
  input: RepoInputCreateCard
): Promise<{ success: boolean; cardId?: number; message: string }> {
  log.info("Creating card", { deckId: input.deckId, word: input.word });
  const cardId = await repoCreateCard(input);
  log.info("Card created", { cardId });
  return { success: true, cardId, message: "Card created successfully" };
}

export async function serviceUpdateCard(
  input: RepoInputUpdateCard
): Promise<{ success: boolean; message: string }> {
  log.info("Updating card", { cardId: input.cardId });
  const card = await repoGetCardById(input.cardId);
  if (!card) {
    return { success: false, message: "Card not found" };
  }
  await repoUpdateCard(input);
  log.info("Card updated", { cardId: input.cardId });
  return { success: true, message: "Card updated successfully" };
}

export async function serviceDeleteCard(
  input: RepoInputDeleteCard
): Promise<{ success: boolean; message: string }> {
  log.info("Deleting card", { cardId: input.cardId });
  const card = await repoGetCardById(input.cardId);
  if (!card) {
    return { success: false, message: "Card not found" };
  }
  await repoDeleteCard(input);
  log.info("Card deleted", { cardId: input.cardId });
  return { success: true, message: "Card deleted successfully" };
}

export async function serviceGetCardById(cardId: number): Promise<RepoOutputCard | null> {
  return repoGetCardById(cardId);
}

export async function serviceGetCardsByDeckId(
  input: RepoInputGetCardsByDeckId
): Promise<RepoOutputCard[]> {
  log.debug("Getting cards by deck", { deckId: input.deckId });
  return repoGetCardsByDeckId(input);
}

export async function serviceGetRandomCard(
  input: RepoInputGetRandomCard
): Promise<RepoOutputCard | null> {
  log.debug("Getting random card", { deckId: input.deckId });
  return repoGetRandomCard(input);
}

export async function serviceGetCardStats(
  deckId: number,
  includeHidden: boolean = false
): Promise<RepoOutputCardStats> {
  log.debug("Getting card stats", { deckId });
  return repoGetCardStats(deckId, includeHidden);
}

export async function serviceCheckDeckOwnership(
  input: ServiceInputCheckDeckOwnership
): Promise<boolean> {
  log.debug("Checking deck ownership", { deckId: input.deckId });
  return serviceCheckDeckOwner({ deckId: input.deckId, userId: input.userId });
}

export async function serviceCheckCardExistsByWord(
  input: RepoInputCheckCardExistsByWord
): Promise<boolean> {
  log.debug("Checking card exists by word", { deckId: input.deckId, word: input.word });
  return repoCheckCardExistsByWord(input);
}

export async function serviceGetCardByWord(
  input: RepoInputCheckCardExistsByWord
): Promise<RepoOutputCard | null> {
  log.debug("Getting card by word", { deckId: input.deckId, word: input.word });
  return repoGetCardByWord(input);
}

export async function serviceReorderCards(
  deckId: number,
  cardIds: number[]
): Promise<{ success: boolean; message: string }> {
  log.info("Reordering cards", { deckId, count: cardIds.length });
  try {
    await repoReorderCards({ deckId, cardIds });
    log.info("Cards reordered", { deckId });
    return { success: true, message: "Cards reordered successfully" };
  } catch (error) {
    log.error("Failed to reorder cards", { error, deckId });
    return { success: false, message: "Failed to reorder cards" };
  }
}
