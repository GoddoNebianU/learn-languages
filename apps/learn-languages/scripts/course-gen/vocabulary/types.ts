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

export interface AnchoredCandidate extends VocabularyCandidate {
  exampleText?: string;
  exampleTranslation?: string;
}

export interface EnrichedCandidate extends AnchoredCandidate {
  translation: string;
  pronunciation: string;
}
