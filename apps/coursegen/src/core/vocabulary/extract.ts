import type { LessonFile } from "@lernu/course/lesson";

const LEADING_TRAILING_NON_WORD = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
const HAS_LETTER = /\p{L}/u;

export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  for (const raw of text.split(/\s+/)) {
    const token = raw.replace(LEADING_TRAILING_NON_WORD, "");
    if (token && HAS_LETTER.test(token)) tokens.push(token);
  }
  return tokens;
}

export function extractSurfaceTokens(
  lesson: Pick<LessonFile, "article" | "dialogue">,
): string[] {
  const texts: string[] = [];
  if (lesson.article?.paragraphs)
    texts.push(...lesson.article.paragraphs.flat());
  if (lesson.dialogue?.lines)
    texts.push(...lesson.dialogue.lines.flatMap((l) => l.sentences));

  const tokens = new Set<string>();
  for (const text of texts)
    for (const token of tokenize(text)) tokens.add(token);
  return [...tokens];
}
