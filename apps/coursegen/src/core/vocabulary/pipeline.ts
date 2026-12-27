import type { LessonFile, VocabularyItem } from "@lernu/course/lesson";
import type { LlmPort } from "../../infra/ports";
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
 * 阶段 1 —— 提取表层 token 并做词干还原。不依赖其他课时,可对多课时
 * 并行运行(LLM adapter 的并发阀会节流实际的 API 调用)。
 */
export async function lemmatizeLesson(
  llm: LlmPort,
  lesson: LessonFile,
  deps: VocabularyPipelineDeps,
): Promise<LemmatizedToken[]> {
  const tokens = extractSurfaceTokens(lesson);
  return lemmatizeTokens(llm, tokens, deps.language);
}

/**
 * 阶段 2 —— 必须按教学顺序串行运行:减去更早课时已教过的 lemma,把每个
 * 新 lemma 锚定到课文中一个真实句子,再用该句子作为消歧上下文做 enrich。
 */
export async function assembleVocabulary(
  llm: LlmPort,
  lesson: LessonFile,
  lemmatized: LemmatizedToken[],
  priorLemmas: ReadonlySet<string>,
  deps: VocabularyPipelineDeps,
): Promise<VocabularyItem[]> {
  const candidates = buildVocabulary(lemmatized, priorLemmas);
  const anchored = pickExamples(candidates, lesson);
  const enriched = await enrichCards(
    llm,
    anchored,
    deps.language,
    deps.learnerLanguage,
  );
  return enriched.map(toVocabularyItem);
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
          ...(e.exampleTranslation
            ? { exampleTranslation: e.exampleTranslation }
            : {}),
        }
      : {}),
  };
}
