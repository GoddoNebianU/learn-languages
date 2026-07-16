import type { LessonFile } from "../course-types";
import { tokenize } from "./extract";
import type { AnchoredCandidate, VocabularyCandidate } from "./types";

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

function findExample(surfaces: string[], spans: ExampleSpan[]): ExampleSpan | null {
  for (const span of spans) {
    if (surfaces.some((s) => span.words.has(s))) return span;
  }
  return null;
}

/**
 * Anchor each candidate to a real sentence from the lesson's own article or
 * dialogue. Dialogue lines come first so their authoritative translation is
 * kept; article sentences (no per-sentence translation) are translated later
 * during enrich. Runs before enrich so the example can be fed back as context.
 */
export function pickExamples(
  candidates: VocabularyCandidate[],
  lesson: Pick<LessonFile, "article" | "dialogue">,
): AnchoredCandidate[] {
  const spans = collectSpans(lesson);
  return candidates.map((candidate) => {
    const example = findExample(candidate.surfaces, spans);
    if (!example) return { ...candidate };
    return {
      ...candidate,
      exampleText: example.text,
      ...(example.translation ? { exampleTranslation: example.translation } : {}),
    };
  });
}
