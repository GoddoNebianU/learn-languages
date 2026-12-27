import type { LessonFile } from "@lernu/course/lesson";

export function lemmasOfVocabulary(
  lesson: Pick<LessonFile, "vocabulary">,
): string[] {
  return (lesson.vocabulary?.items ?? []).map((i) => i.word).filter(Boolean);
}

export class LemmaStore {
  private readonly lemmas = new Set<string>();

  get size(): number {
    return this.lemmas.size;
  }

  snapshot(): ReadonlySet<string> {
    return this.lemmas;
  }

  addLemmas(lemmas: string[]): void {
    for (const lemma of lemmas) if (lemma) this.lemmas.add(lemma);
  }
}
