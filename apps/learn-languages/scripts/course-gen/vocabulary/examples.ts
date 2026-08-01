import type { LessonFile } from "../course-types";
import { tokenize } from "./extract";
import type { AnchoredCandidate, VocabularyCandidate } from "./types";

interface ExampleSpan {
  text: string;
  translation?: string;
  words: Set<string>;
}

function toSpan(text: string, translation?: string): ExampleSpan {
  return { text, translation, words: new Set(tokenize(text)) };
}

function collectSpans(lesson: Pick<LessonFile, "article" | "dialogue">): ExampleSpan[] {
  const spans: ExampleSpan[] = [];
  // 对话以整行为单位：translation 是行级对齐，按句拆开会丢失译文关联。
  if (lesson.dialogue?.lines) {
    for (const line of lesson.dialogue.lines) {
      spans.push(toSpan(line.sentences.join(" "), line.translation));
    }
  }
  // 文章已按句存储，直接展平；文章无逐句译文。
  if (lesson.article?.paragraphs) {
    for (const sentence of lesson.article.paragraphs.flat()) {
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
  lesson: Pick<LessonFile, "article" | "dialogue">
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
