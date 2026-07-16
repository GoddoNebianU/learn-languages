import type { LessonFile } from "../course-types";
import type { VocabularyItem } from "../../../src/modules/course/course-content-schemas";
import type { LemmatizedToken } from "./types";
import { extractSurfaceTokens } from "./extract";
import { lemmatizeTokens } from "./lemmatize";
import { buildVocabulary } from "./build";
import { enrichCandidates } from "./enrich";
import { attachExamples } from "./examples";

export interface VocabularyPipelineDeps {
  language: string;
  learnerLanguage: string;
}

/**
 * Phase 1 — extract surface tokens and lemmatize them. No dependency on other
 * lessons, so safe to run for many lessons in parallel (the DeepSeek client's
 * own concurrency valve throttles the actual API calls).
 */
export async function lemmatizeLesson(lesson: LessonFile, deps: VocabularyPipelineDeps): Promise<LemmatizedToken[]> {
  const tokens = extractSurfaceTokens(lesson);
  return lemmatizeTokens(tokens, deps.language);
}

/**
 * Phase 2 — subtract lemmas already taught by earlier lessons (pure), enrich
 * only the new lemmas into full cards (LLM), attach example sentences from the
 * lesson's own text (pure). Depends on the cumulative prior-lesson lemma set,
 * so this stage MUST run sequentially in teaching order.
 */
export async function assembleVocabulary(
  lesson: LessonFile,
  lemmatized: LemmatizedToken[],
  priorLemmas: ReadonlySet<string>,
  deps: VocabularyPipelineDeps,
): Promise<VocabularyItem[]> {
  const candidates = buildVocabulary(lemmatized, priorLemmas);
  const enriched = await enrichCandidates(candidates, deps.language, deps.learnerLanguage);
  return attachExamples(enriched, lesson);
}

/** Run both phases for a single lesson. */
export async function generateLessonVocabulary(
  lesson: LessonFile,
  priorLemmas: ReadonlySet<string>,
  deps: VocabularyPipelineDeps,
): Promise<VocabularyItem[]> {
  const lemmatized = await lemmatizeLesson(lesson, deps);
  return assembleVocabulary(lesson, lemmatized, priorLemmas, deps);
}