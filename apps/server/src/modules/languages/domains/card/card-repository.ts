import { z } from "zod";
import { Prisma } from "@generated/client";
import { getDb } from "@/db";
import { ValidateError } from "@/lib/errors";
import { positiveId, paginationSchema } from "../../validate";

const meaning = z.object({
  partOfSpeech: z.string().nullable(),
  definition: z.string(),
  examples: z.array(
    z.object({ example: z.string(), translation: z.string().nullish() }),
  ),
});
const fields = z.object({
  word: z.string().min(1),
  ipa: z.string().nullish(),
  queryLang: z.string().min(1),
  cardType: z.enum(["WORD", "PHRASE", "SENTENCE"]),
  meanings: z.array(meaning),
});
export const cardSchema = fields.extend({
  queryLang: fields.shape.queryLang.default("English"),
  cardType: fields.shape.cardType.default("WORD"),
  meanings: fields.shape.meanings.default([]),
});
export const editSchema = fields
  .partial()
  .extend({ hidden: z.boolean().optional() });
export const pageSchema = paginationSchema.extend({
  deckId: positiveId,
  includeHidden: z.boolean().optional(),
  limit: positiveId.max(200).default(200),
});

const select = {
  id: true,
  deckId: true,
  word: true,
  ipa: true,
  queryLang: true,
  cardType: true,
  hidden: true,
  createdAt: true,
  updatedAt: true,
  meanings: {
    orderBy: { id: "asc" },
    select: {
      partOfSpeech: true,
      definition: true,
      examples: {
        orderBy: { id: "asc" },
        select: { example: true, translation: true },
      },
    },
  },
} satisfies Prisma.CardSelect;

function nested(meanings: z.infer<typeof meaning>[]) {
  return meanings.map(({ examples, ...fields }) => ({
    ...fields,
    examples: { create: examples },
  }));
}

export async function createCard(
  deckId: number,
  { meanings, ...data }: z.infer<typeof cardSchema>,
) {
  const sortOrder = await getDb().card.count({ where: { deckId } });
  try {
    return await getDb().card.create({
      data: {
        deckId,
        sortOrder,
        ...data,
        meanings: { create: nested(meanings) },
      },
      select,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new ValidateError(
        `Card with word "${data.word}" already exists in this deck`,
      );
    throw error;
  }
}

export function updateCard(
  id: number,
  { meanings, ...fields }: z.infer<typeof editSchema>,
) {
  return getDb().card.update({
    where: { id },
    data: {
      ...fields,
      meanings: meanings
        ? { deleteMany: {}, create: nested(meanings) }
        : undefined,
    },
    select,
  });
}

export function cardByWord(deckId: number, word: string) {
  return getDb().card.findUnique({
    where: { deckId_word: { deckId, word } },
    select,
  });
}

export function listCards({
  deckId,
  includeHidden,
  limit,
  offset,
}: z.infer<typeof pageSchema>) {
  return getDb().card.findMany({
    where: { deckId, hidden: includeHidden ? undefined : false },
    select,
    orderBy: [{ sortOrder: "asc" }, { id: "desc" }],
    take: limit,
    skip: offset,
  });
}

export async function ownsCard(id: number, userId: string) {
  return Boolean(
    await getDb().card.findUnique({
      where: { id, deck: { userId } },
      select: { id: true },
    }),
  );
}
