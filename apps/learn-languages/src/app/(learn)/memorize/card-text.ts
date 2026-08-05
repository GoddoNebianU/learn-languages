import type { ActionOutputCard } from "@/modules/card/card-action-dto";

/**
 * 卡片正反面文本工具（单卡模式与词墙模式共享，避免重复实现）。
 *
 * - 正向：正面 = 单词，背面 = 释义/例句
 * - 反向（isReversed）：正面 = 释义聚合，背面 = 单词
 */

/** 聚合全部释义为一段朗读文本（含词性前缀，按序以 "; " 连接）。 */
function joinDefinitions(card: ActionOutputCard): string {
  return card.meanings
    .map((m) => (m.partOfSpeech ? `${m.partOfSpeech}: ${m.definition}` : m.definition))
    .join("; ");
}

/** 正面展示文本。 */
export function getFrontText(card: ActionOutputCard, isReversed: boolean): string {
  if (isReversed) {
    return joinDefinitions(card);
  }
  return card.word;
}

/**
 * 键盘快捷键朗读的背面文本：正向 = 全部释义（只读释义不读例句，多个释义顺序连续朗读），
 * 反向 = 单词。
 */
export function getBackSpeakText(card: ActionOutputCard, isReversed: boolean): string {
  if (isReversed) {
    return card.word;
  }
  return joinDefinitions(card);
}

/** 背面用于 TTS 的文本（例句拼接或单词）。 */
export function getBackText(card: ActionOutputCard, isReversed: boolean): string {
  if (isReversed) {
    return card.word;
  }
  return card.meanings
    .flatMap((m) => m.examples.map((e) => e.example))
    .filter(Boolean)
    .join(" ");
}

/** 卡片背面在词墙小卡上显示的首条释义（无则回退到单词）。 */
export function getPrimaryDefinition(card: ActionOutputCard, isReversed: boolean): string {
  if (isReversed) {
    return card.word;
  }
  return card.meanings[0]?.definition ?? card.word;
}
