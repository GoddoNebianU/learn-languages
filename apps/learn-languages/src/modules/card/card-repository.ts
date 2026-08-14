import type {
  RepoInputCreateCard,
  RepoInputUpdateCard,
  RepoInputDeleteCard,
  RepoInputGetCardsByDeckId,
  RepoInputGetRandomCard,
  RepoInputCheckCardOwnership,
  RepoInputCheckCardExistsByWord,
  RepoOutputCard,
  RepoOutputCardStats,
  CardMeaning,
  RepoInputReorderCards,
} from "./card-repository-dto";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { Prisma } from "../../../generated/prisma/client";
import { ValidateError } from "@lernu/infra-tooling/errors";

const log = createLogger("card-repository");

/** Prisma P2002 = unique constraint violation（@@unique([deckId, word]) 竞态兜底）。 */
function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

export async function repoCreateCard(input: RepoInputCreateCard): Promise<number> {
  log.debug("Creating card", { deckId: input.deckId, word: input.word });
  const maxSortOrder = await prisma.card.count({ where: { deckId: input.deckId } });
  try {
    const card = await prisma.card.create({
      data: {
        deckId: input.deckId,
        word: input.word,
        ipa: input.ipa,
        queryLang: input.queryLang,
        cardType: input.cardType,
        sortOrder: maxSortOrder,
        meanings: {
          create: input.meanings.map((m: CardMeaning) => ({
            partOfSpeech: m.partOfSpeech,
            definition: m.definition,
            examples: {
              create: (m.examples ?? []).map((e) => ({
                example: e.example,
                translation: e.translation ?? null,
              })),
            },
          })),
        },
      },
    });
    log.info("Card created", { cardId: card.id });
    return card.id;
  } catch (e) {
    if (isUniqueViolation(e)) {
      throw new ValidateError(`Card with word "${input.word}" already exists in this deck`);
    }
    throw e;
  }
}

export async function repoUpdateCard(input: RepoInputUpdateCard): Promise<void> {
  log.debug("Updating card", { cardId: input.cardId });
  await prisma.$transaction(async (tx) => {
    if (input.word !== undefined) {
      await tx.card.update({
        where: { id: input.cardId },
        data: { word: input.word },
      });
    }
    if (input.ipa !== undefined) {
      await tx.card.update({
        where: { id: input.cardId },
        data: { ipa: input.ipa },
      });
    }
    if (input.meanings !== undefined) {
      await tx.cardMeaning.deleteMany({
        where: { cardId: input.cardId },
      });
      await tx.cardMeaning.createMany({
        data: input.meanings.map((m: CardMeaning) => ({
          cardId: input.cardId,
          partOfSpeech: m.partOfSpeech,
          definition: m.definition,
        })),
      });
      const createdMeanings = await tx.cardMeaning.findMany({
        where: { cardId: input.cardId },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      const meanings = input.meanings;
      const allExamples = createdMeanings.slice(0, meanings.length).flatMap((meaning, i) =>
        (meanings[i].examples ?? []).map((e) => ({
          meaningId: meaning.id,
          example: e.example,
          translation: e.translation ?? null,
        }))
      );
      if (allExamples.length > 0) {
        await tx.cardExample.createMany({ data: allExamples });
      }
    }
    if (input.hidden !== undefined) {
      await tx.card.update({
        where: { id: input.cardId },
        data: { hidden: input.hidden },
      });
    }
    await tx.card.update({
      where: { id: input.cardId },
      data: { updatedAt: new Date() },
    });
  });
  log.info("Card updated", { cardId: input.cardId });
}

export async function repoDeleteCard(input: RepoInputDeleteCard): Promise<void> {
  log.debug("Deleting card", { cardId: input.cardId });
  await prisma.card.delete({
    where: { id: input.cardId },
  });
  log.info("Card deleted", { cardId: input.cardId });
}

export async function repoGetCardById(cardId: number): Promise<RepoOutputCard | null> {
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: {
      meanings: {
        select: {
          partOfSpeech: true,
          definition: true,
          examples: { select: { example: true, translation: true }, orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  return card as RepoOutputCard | null;
}

export async function repoGetCardsByDeckId(
  input: RepoInputGetCardsByDeckId
): Promise<RepoOutputCard[]> {
  const { deckId, limit, offset = 0, includeHidden = false } = input;
  const cards = await prisma.card.findMany({
    where: includeHidden ? { deckId } : { deckId, hidden: false },
    include: {
      meanings: {
        select: {
          partOfSpeech: true,
          definition: true,
          examples: { select: { example: true, translation: true }, orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    take: limit ?? 200,
    skip: offset,
  });
  log.debug("Fetched cards by deck", { deckId, count: cards.length });
  return cards as RepoOutputCard[];
}

export async function repoGetRandomCard(
  input: RepoInputGetRandomCard
): Promise<RepoOutputCard | null> {
  const { deckId, excludeIds = [], includeHidden = false } = input;
  const baseWhere = includeHidden ? { deckId } : { deckId, hidden: false };
  const whereClause =
    excludeIds.length > 0 ? { ...baseWhere, id: { notIn: excludeIds } } : baseWhere;
  const count = await prisma.card.count({ where: whereClause });
  if (count === 0) {
    return null;
  }
  const skip = Math.floor(Math.random() * count);
  const cards = await prisma.card.findMany({
    where: whereClause,
    include: {
      meanings: {
        select: {
          partOfSpeech: true,
          definition: true,
          examples: { select: { example: true, translation: true }, orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    skip,
    take: 1,
  });
  const card = cards[0];
  if (!card) {
    return null;
  }
  log.debug("Got random card", { cardId: card.id, deckId });
  return card as RepoOutputCard;
}

export async function repoGetCardDeckOwnerId(cardId: number): Promise<string | null> {
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: {
      deck: {
        select: { userId: true },
      },
    },
  });
  return card?.deck.userId ?? null;
}

export async function repoCheckCardOwnership(input: RepoInputCheckCardOwnership): Promise<boolean> {
  const ownerId = await repoGetCardDeckOwnerId(input.cardId);
  return ownerId === input.userId;
}

export async function repoGetCardStats(
  deckId: number,
  includeHidden: boolean = false
): Promise<RepoOutputCardStats> {
  const where = includeHidden ? { deckId } : { deckId, hidden: false };
  const total = await prisma.card.count({ where });
  return { total };
}

export async function repoGetCardHash(
  deckId: number,
  includeHidden: boolean = false
): Promise<{ total: number; lastModified: string }> {
  const where = includeHidden ? { deckId } : { deckId, hidden: false };
  const [total, latest] = await Promise.all([
    prisma.card.count({ where }),
    prisma.card.findFirst({
      where,
      select: { updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
  ]);
  return { total, lastModified: latest?.updatedAt?.toISOString() ?? "" };
}

export async function repoCheckCardExistsByWord(
  input: RepoInputCheckCardExistsByWord
): Promise<boolean> {
  const count = await prisma.card.count({
    where: { deckId: input.deckId, word: input.word },
  });
  return count > 0;
}

export async function repoGetCardByWord(
  input: RepoInputCheckCardExistsByWord
): Promise<RepoOutputCard | null> {
  const card = await prisma.card.findFirst({
    where: { deckId: input.deckId, word: input.word },
    include: {
      meanings: {
        select: {
          partOfSpeech: true,
          definition: true,
          examples: { select: { example: true, translation: true }, orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  return card as RepoOutputCard | null;
}

export async function repoReorderCards(input: RepoInputReorderCards): Promise<void> {
  log.debug("Reordering cards", { deckId: input.deckId, count: input.cardIds.length });
  await prisma.$transaction(
    input.cardIds.map((cardId, index) =>
      prisma.card.update({
        where: { id: cardId, deckId: input.deckId },
        data: { sortOrder: index, updatedAt: new Date() },
      })
    )
  );
  log.info("Cards reordered", { deckId: input.deckId, count: input.cardIds.length });
}
