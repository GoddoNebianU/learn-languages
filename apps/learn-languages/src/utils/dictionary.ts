import type { CardType } from "@/modules/card/card-action-dto";
import type { TSharedItem } from "@/shared/types/dictionary-type";

/**
 * 把词典查询结果转换成卡片创建的 payload 字段（cardType + ipa + meanings）。所有
 * 把查到的词保存为卡片的入口（NormalMode、ReadingMode）都共享它，使卡片类型启发式
 * 与释义映射集中在同一处。
 *
 * `deckId`、`word`、`queryLang` 是调用方特有的，不在此包含。
 */
export function buildCardPayloadFromLookup(data: TSharedItem): {
  cardType: CardType;
  ipa: string | null;
  meanings: Array<{
    partOfSpeech: string | null;
    definition: string;
    examples: Array<{ example: string; translation: string | null }>;
  }>;
} {
  const hasIpa = data.entries.some((e) => e.ipa);
  const hasSpaces = data.standardForm.includes(" ");

  let cardType: CardType = "WORD";
  if (!hasIpa) {
    cardType = "SENTENCE";
  } else if (hasSpaces) {
    cardType = "PHRASE";
  }

  const ipa = data.entries.find((e) => e.ipa)?.ipa ?? null;
  const meanings = data.entries.map((e) => ({
    partOfSpeech: e.partOfSpeech ?? null,
    definition: e.definition,
    examples: e.example ? [{ example: e.example, translation: e.exampleTranslation ?? null }] : [],
  }));

  return { cardType, ipa, meanings };
}

/**
 * 构造 `/dictionary?q=&ql=&dl=` 搜索 URL，用于从任意词典入口（NormalMode 点词、
 * ReadingMode 点词、DictionaryModal 的「在词典中打开」链接）跳转到主词典页。
 */
export function buildDictionaryUrl(
  word: string,
  queryLang: string,
  definitionLang: string
): string {
  const params = new URLSearchParams({
    q: word,
    ql: queryLang,
    dl: definitionLang,
  });
  return `/dictionary?${params.toString()}`;
}
