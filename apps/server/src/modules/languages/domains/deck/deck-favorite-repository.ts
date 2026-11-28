import { prisma } from "@/modules/languages/db";
import type {
  RepoInputToggleDeckFavorite,
  RepoInputCheckDeckFavorite,
  RepoInputCheckDeckFavorites,
  RepoInputSearchPublicDecks,
  RepoInputGetUserFavoriteDecks,
  RepoOutputPublicDeck,
  RepoOutputDeckFavorite,
  RepoOutputUserFavoriteDeck,
} from "./deck-repository-dto";
import { Visibility } from "@generated/languages/enums";
import { createLogger } from "@/modules/languages/logging";
import { mapDeckToPublicOutput } from "./deck-repository";

const log = createLogger("deck-favorite-repository");

export async function repoToggleDeckFavorite(
  input: RepoInputToggleDeckFavorite,
): Promise<RepoOutputDeckFavorite> {
  log.debug("Toggling deck favorite", {
    userId: input.userId,
    deckId: input.deckId,
  });
  const result = await prisma.$transaction(async (tx) => {
    const deleted = await tx.deckFavorite.deleteMany({
      where: {
        userId: input.userId,
        deckId: input.deckId,
      },
    });

    let isFavorited: boolean;
    if (deleted.count > 0) {
      isFavorited = false;
    } else {
      await tx.deckFavorite.create({
        data: {
          userId: input.userId,
          deckId: input.deckId,
        },
      });
      isFavorited = true;
    }

    const favoriteCount = await tx.deckFavorite.count({
      where: { deckId: input.deckId },
    });

    return { isFavorited, favoriteCount };
  });

  log.info("Deck favorite toggled", {
    isFavorited: result.isFavorited,
    favoriteCount: result.favoriteCount,
    deckId: input.deckId,
  });
  return result;
}

export async function repoCheckDeckFavorite(
  input: RepoInputCheckDeckFavorite,
): Promise<RepoOutputDeckFavorite> {
  const favorite = await prisma.deckFavorite.findUnique({
    where: {
      userId_deckId: {
        userId: input.userId,
        deckId: input.deckId,
      },
    },
  });

  const deck = await prisma.deck.findUnique({
    where: { id: input.deckId },
    include: {
      _count: {
        select: { favorites: true },
      },
    },
  });

  return {
    isFavorited: !!favorite,
    favoriteCount: deck?._count?.favorites ?? 0,
  };
}

export async function repoCheckDeckFavorites(
  input: RepoInputCheckDeckFavorites,
): Promise<Map<number, RepoOutputDeckFavorite>> {
  if (input.deckIds.length === 0) {
    return new Map();
  }

  const [favoritedRows, countRows] = await Promise.all([
    prisma.deckFavorite.findMany({
      where: { userId: input.userId, deckId: { in: input.deckIds } },
      select: { deckId: true },
      take: 500,
    }),
    prisma.deckFavorite.groupBy({
      by: ["deckId"],
      where: { deckId: { in: input.deckIds } },
      _count: { _all: true },
    }),
  ]);

  const favoritedSet = new Set(favoritedRows.map((r) => r.deckId));
  const result = new Map<number, RepoOutputDeckFavorite>();

  for (const deckId of input.deckIds) {
    result.set(deckId, {
      isFavorited: favoritedSet.has(deckId),
      favoriteCount: 0,
    });
  }

  for (const row of countRows) {
    const entry = result.get(row.deckId);
    if (entry) {
      entry.favoriteCount = row._count._all;
    }
  }

  return result;
}

export async function repoSearchPublicDecks(
  input: RepoInputSearchPublicDecks,
): Promise<RepoOutputPublicDeck[]> {
  const { query, limit = 50, offset = 0 } = input;
  log.debug("Searching public decks", { query, limit, offset });

  const decks = await prisma.deck.findMany({
    where: {
      visibility: Visibility.PUBLIC,
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { desc: { contains: query, mode: "insensitive" } },
      ],
    },
    include: {
      _count: {
        select: { cards: true, favorites: true },
      },
      user: {
        select: { name: true, username: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    skip: offset,
  });

  log.debug("Searched public decks", { query, count: decks.length });
  return decks.map(mapDeckToPublicOutput);
}

export async function repoGetUserFavoriteDecks(
  input: RepoInputGetUserFavoriteDecks,
): Promise<RepoOutputUserFavoriteDeck[]> {
  log.debug("Getting user favorite decks", { userId: input.userId });
  const favorites = await prisma.deckFavorite.findMany({
    where: { userId: input.userId },
    include: {
      deck: {
        include: {
          _count: {
            select: { cards: true, favorites: true },
          },
          user: {
            select: { name: true, username: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  log.debug("Fetched user favorite decks", {
    userId: input.userId,
    count: favorites.length,
  });
  return favorites.map((fav) => ({
    ...mapDeckToPublicOutput(fav.deck),
    favoritedAt: fav.createdAt,
  }));
}
