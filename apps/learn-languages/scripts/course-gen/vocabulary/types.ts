export interface LemmatizedToken {
  surface: string;
  lemma: string;
  pos: string;
}

export interface VocabularyCandidate {
  lemma: string;
  pos: string;
  surfaces: string[];
}

export interface EnrichedCandidate extends VocabularyCandidate {
  translation: string;
  pronunciation: string;
}
