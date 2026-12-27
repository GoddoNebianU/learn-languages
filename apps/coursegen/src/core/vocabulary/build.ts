import type { LemmatizedToken, VocabularyCandidate } from "./types";

export function buildVocabulary(
  tokens: LemmatizedToken[],
  priorLemmas: ReadonlySet<string>,
): VocabularyCandidate[] {
  const byLemma = new Map<string, VocabularyCandidate>();
  for (const t of tokens) {
    if (!t.lemma || priorLemmas.has(t.lemma)) continue;
    const existing = byLemma.get(t.lemma);
    if (existing) {
      if (!existing.surfaces.includes(t.surface))
        existing.surfaces.push(t.surface);
    } else {
      byLemma.set(t.lemma, {
        lemma: t.lemma,
        pos: t.pos,
        surfaces: [t.surface],
      });
    }
  }
  return [...byLemma.values()];
}
