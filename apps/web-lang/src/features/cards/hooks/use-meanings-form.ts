import { useState } from "react";

import type { MeaningWithId } from "@/features/cards/types";

function createMeaning(): MeaningWithId {
  return { partOfSpeech: null, definition: "", examples: [], id: crypto.randomUUID() };
}

function createExample() {
  return { id: crypto.randomUUID(), example: "", translation: null };
}

/** Shared meaning/example editor state for AddCardModal and EditCardModal. */
export function useMeaningsForm(initialMeanings?: MeaningWithId[]) {
  const [meanings, setMeanings] = useState<MeaningWithId[]>(initialMeanings ?? [createMeaning()]);

  const addMeaning = () => {
    setMeanings((prev) => [...prev, createMeaning()]);
  };

  const removeMeaning = (index: number) => {
    setMeanings((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const updateMeaning = (index: number, field: "partOfSpeech" | "definition", value: string) => {
    setMeanings((prev) =>
      prev.map((meaning, i) => (i === index ? { ...meaning, [field]: value || null } : meaning))
    );
  };

  const addExample = (meaningIndex: number) => {
    setMeanings((prev) =>
      prev.map((meaning, i) =>
        i === meaningIndex
          ? { ...meaning, examples: [...meaning.examples, createExample()] }
          : meaning
      )
    );
  };

  const removeExample = (meaningIndex: number, exampleIndex: number) => {
    setMeanings((prev) =>
      prev.map((meaning, i) =>
        i === meaningIndex
          ? { ...meaning, examples: meaning.examples.filter((_, index) => index !== exampleIndex) }
          : meaning
      )
    );
  };

  const updateExample = (
    meaningIndex: number,
    exampleIndex: number,
    field: "example" | "translation",
    value: string
  ) => {
    setMeanings((prev) =>
      prev.map((meaning, i) =>
        i === meaningIndex
          ? {
              ...meaning,
              examples: meaning.examples.map((example, index) =>
                index === exampleIndex ? { ...example, [field]: value || null } : example
              ),
            }
          : meaning
      )
    );
  };

  return {
    meanings,
    setMeanings,
    addMeaning,
    removeMeaning,
    updateMeaning,
    addExample,
    removeExample,
    updateExample,
  };
}
