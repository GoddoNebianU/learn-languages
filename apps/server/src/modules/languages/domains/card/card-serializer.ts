import { z } from "zod";
import type { RepoOutputCard } from "./card-repository-dto";

/**
 * `/api/v1/cards` 和 `/api/v1/decks/[id]/cards` 下公开 REST API 的共享 DTO 形状。
 * 与 `card-action-dto.ts`（为 server action 使用更严格的校验器）分开维护，因为 REST
 * 层为外部集成方应用更宽松的默认值。
 *
 * `examples` 在一个 meaning 内是必填的（与原 PUT 校验器一致）；POST 外层包加了
 * `.default([])`，使请求可以完全省略 meanings 数组。
 */

const restCardExampleSchema = z.object({
  example: z.string(),
  translation: z.string().nullable().optional(),
});

const restCardMeaningSchema = z.object({
  partOfSpeech: z.string().nullable(),
  definition: z.string(),
  examples: z.array(restCardExampleSchema),
});

export const restCardCreateSchema = z.object({
  word: z.string().min(1),
  ipa: z.string().nullable().optional(),
  queryLang: z.string().optional().default("English"),
  cardType: z.enum(["WORD", "PHRASE", "SENTENCE"]).optional().default("WORD"),
  meanings: z.array(restCardMeaningSchema).optional().default([]),
});

export const restCardUpdateSchema = z.object({
  word: z.string().min(1).optional(),
  ipa: z.string().nullable().optional(),
  queryLang: z.string().optional(),
  cardType: z.enum(["WORD", "PHRASE", "SENTENCE"]).optional(),
  hidden: z.boolean().optional(),
  meanings: z.array(restCardMeaningSchema).optional(),
});

type CardMeaningInput = {
  partOfSpeech: string | null;
  definition: string;
  examples: Array<{ example: string; translation?: string | null }>;
};

export function serializeCardMeanings(meanings: readonly CardMeaningInput[]) {
  return meanings.map((m) => ({
    partOfSpeech: m.partOfSpeech,
    definition: m.definition,
    examples: (m.examples ?? []).map((e) => ({
      example: e.example,
      translation: e.translation,
    })),
  }));
}

/** 8 字段卡片映射：公开 REST 与 server action 共用的单一来源。 */
export function serializeCard(card: RepoOutputCard) {
  return {
    id: card.id,
    deckId: card.deckId,
    word: card.word,
    ipa: card.ipa,
    queryLang: card.queryLang,
    cardType: card.cardType,
    hidden: card.hidden,
    meanings: serializeCardMeanings(card.meanings ?? []),
  };
}
