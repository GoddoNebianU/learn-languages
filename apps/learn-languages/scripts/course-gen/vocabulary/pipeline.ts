import type { LessonFile } from "../course-types";
import type { VocabularyItem } from "../../../src/modules/course/course-content-schemas";
import type { EnrichedCandidate, LemmatizedToken } from "./types";
import { extractSurfaceTokens } from "./extract";
import { lemmatizeTokens } from "./lemmatize";
import { buildVocabulary } from "./build";
import { enrichCards } from "./enrich";
import { pickExamples } from "./examples";

export interface VocabularyPipelineDeps {
  language: string;
  learnerLanguage: string;
}

/**
 * 阶段 1 —— 提取表层 token 并做词干还原。不依赖其他课时，因此可以安全地
 * 对多个课时并行运行（DeepSeek 客户端自带的并发阀会节流实际的 API 调用）。
 */
export async function lemmatizeLesson(
  lesson: LessonFile,
  deps: VocabularyPipelineDeps
): Promise<LemmatizedToken[]> {
  const tokens = extractSurfaceTokens(lesson);
  return lemmatizeTokens(tokens, deps.language);
}

/**
 * 阶段 2 —— 必须按教学顺序串行运行：减去更早课时已教过的 lemma，把每个新
 * lemma 锚定到课文中一个真实句子，再用该句子作为消歧上下文做 enrich。
 */
export async function assembleVocabulary(
  lesson: LessonFile,
  lemmatized: LemmatizedToken[],
  priorLemmas: ReadonlySet<string>,
  deps: VocabularyPipelineDeps
): Promise<VocabularyItem[]> {
  const candidates = buildVocabulary(lemmatized, priorLemmas);
  const anchored = pickExamples(candidates, lesson);
  const enriched = await enrichCards(anchored, deps.language, deps.learnerLanguage);
  return enriched.map(toVocabularyItem);
}

/** 对单个课时运行两个阶段。 */
export async function generateLessonVocabulary(
  lesson: LessonFile,
  priorLemmas: ReadonlySet<string>,
  deps: VocabularyPipelineDeps
): Promise<VocabularyItem[]> {
  const lemmatized = await lemmatizeLesson(lesson, deps);
  return assembleVocabulary(lesson, lemmatized, priorLemmas, deps);
}

function toVocabularyItem(e: EnrichedCandidate): VocabularyItem {
  return {
    word: e.lemma,
    pronunciation: e.pronunciation,
    translation: e.translation,
    partOfSpeech: e.pos,
    ...(e.exampleText
      ? {
          example: e.exampleText,
          ...(e.exampleTranslation ? { exampleTranslation: e.exampleTranslation } : {}),
        }
      : {}),
  };
}
