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
 * Phase 1 — extract surface tokens and lemmatize them. No dependency on other
 * lessons, so safe to run for many lessons in parallel (the DeepSeek client's
 * own concurrency valve throttles the actual API calls).
 */
export async function lemmatizeLesson(
  lesson: LessonFile,
  deps: VocabularyPipelineDeps
): Promise<LemmatizedToken[]> {
  const tokens = extractSurfaceTokens(lesson);
  return lemmatizeTokens(tokens, deps.language);
}

/**
 * Phase 2 — must run sequentially in teaching order: subtract lemmas already
 * taught by earlier lessons, anchor each new lemma to a real lesson sentence,
 * then enrich with that sentence as disambiguating context.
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

/** Run both phases for a single lesson. */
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
