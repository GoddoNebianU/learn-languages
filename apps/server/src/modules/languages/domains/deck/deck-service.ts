import { z } from "zod";
import { getDb } from "@/db";
import { visibilitySchema } from "../../validate";

export const deckSchema = z.object({
  name: z.string().trim().min(1).max(100),
  desc: z.string().max(500).optional(),
  visibility: visibilitySchema.optional(),
});

const include = { _count: { select: { cards: true } } };
function summarize<T extends { sortOrder: number; _count: { cards: number } }>({
  sortOrder: _,
  _count,
  ...deck
}: T) {
  return { ...deck, cardCount: _count.cards };
}

export async function serviceCheckOwnership({
  deckId,
  userId,
}: {
  deckId: number;
  userId: string;
}) {
  const deck = await getDb().deck.findUnique({
    where: { id: deckId },
    select: { userId: true },
  });
  return deck?.userId === userId;
}

export async function createDeck(
  userId: string,
  input: z.infer<typeof deckSchema>,
) {
  const sortOrder = await getDb().deck.count({ where: { userId } });
  return summarize(
    await getDb().deck.create({
      data: { ...input, userId, sortOrder },
      include,
    }),
  );
}

export async function getDeck(id: number) {
  const deck = await getDb().deck.findUnique({ where: { id }, include });
  return deck && summarize(deck);
}

export async function listDecks(userId: string, viewer: string | null) {
  const decks = await getDb().deck.findMany({
    where: { userId, visibility: viewer === userId ? undefined : "PUBLIC" },
    include,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    take: 500,
  });
  return decks.map(summarize);
}

export async function updateDeck(
  id: number,
  userId: string,
  data: Partial<z.infer<typeof deckSchema>>,
) {
  return summarize(
    await getDb().deck.update({ where: { id, userId }, data, include }),
  );
}

export async function deleteDeck(id: number, userId: string) {
  await getDb().deck.delete({ where: { id, userId } });
}
