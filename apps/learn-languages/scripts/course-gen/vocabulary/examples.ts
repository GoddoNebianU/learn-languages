import type { LessonFile } from "../course-types";
import type { VocabularyItem } from "../../../src/modules/course/course-content-schemas";
import { tokenize } from "./extract";
import type { EnrichedCandidate } from "./types";

interface ExampleSpan {
  text: string;
  translation?: string;
  words: Set<string>;
}

const SENTENCE_SPLIT = /[.؟!?！？\n]+/u;

function toSpan(text: string, translation?: string): ExampleSpan {
  return { text, translation, words: new Set(tokenize(text)) };
}

function collectSpans(lesson: Pick<LessonFile, "article" | "dialogue">): ExampleSpan[] {
  const spans: ExampleSpan[] = [];
  if (lesson.dialogue?.lines) {
    for (const line of lesson.dialogue.lines) spans.push(toSpan(line.text, line.translation));
  }
  if (lesson.article?.body) {
    for (const sentence of lesson.article.body.split(SENTENCE_SPLIT)) {
      const trimmed = sentence.trim();
      if (trimmed) spans.push(toSpan(trimmed));
    }
  }
  return spans;
}

function findExample(candidate: EnrichedCandidate, spans: ExampleSpan[]): ExampleSpan | null {
  for (const span of spans) {
    if (candidate.surfaces.some((s) => span.words.has(s))) return span;
  }
  return null;
}

export function attachExamples(
  candidates: EnrichedCandidate[],
  lesson: Pick<LessonFile, "article" | "dialogue">,
): VocabularyItem[] {
  const spans = collectSpans(lesson);
  return candidates.map((candidate) => {
    const example = findExample(candidate, spans);
    return {
      word: candidate.lemma,
      pronunciation: candidate.pronunciation,
      translation: candidate.translation,
      partOfSpeech: candidate.pos,
      ...(example
        ? { example: example.text, ...(example.translation ? { exampleTranslation: example.translation } : {}) }
        : {}),
    };
  });
}
