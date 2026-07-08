"use client";

import { useCallback, useState } from "react";
import type { CardExample, CardMeaning } from "@/modules/card/card-action-dto";

export type ExampleWithId = CardExample & { id: string };
export type MeaningWithId = Omit<CardMeaning, "examples"> & {
  id: string;
  examples: ExampleWithId[];
};

function createMeaning(): MeaningWithId {
  return { partOfSpeech: null, definition: "", examples: [], id: crypto.randomUUID() };
}

function createExample(): ExampleWithId {
  return { id: crypto.randomUUID(), example: "", translation: null };
}

/**
 * Shared state + handlers for editing a card's meanings/examples list.
 * Used by both AddCardModal and EditCardModal to avoid duplicating the
 * ~6 manipulation functions and the MeaningWithId/ExampleWithId types.
 *
 * Index-based signatures match the original inline implementations so callers
 * (and the shared MeaningsEditor) can use the positions directly.
 */
export function useMeaningsForm(initialMeanings?: MeaningWithId[]) {
  const [meanings, setMeanings] = useState<MeaningWithId[]>(
    initialMeanings ?? [createMeaning()],
  );

  const addMeaning = useCallback(() => {
    setMeanings((prev) => [...prev, createMeaning()]);
  }, []);

  const removeMeaning = useCallback((index: number) => {
    setMeanings((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }, []);

  const updateMeaning = useCallback(
    (index: number, field: "partOfSpeech" | "definition", value: string) => {
      setMeanings((prev) =>
        prev.map((m, i) => (i === index ? { ...m, [field]: value || null } : m)),
      );
    },
    [],
  );

  const addExample = useCallback((meaningIndex: number) => {
    setMeanings((prev) =>
      prev.map((m, i) =>
        i === meaningIndex ? { ...m, examples: [...m.examples, createExample()] } : m,
      ),
    );
  }, []);

  const removeExample = useCallback((meaningIndex: number, exampleIndex: number) => {
    setMeanings((prev) =>
      prev.map((m, i) =>
        i === meaningIndex
          ? { ...m, examples: m.examples.filter((_, ei) => ei !== exampleIndex) }
          : m,
      ),
    );
  }, []);

  const updateExample = useCallback(
    (
      meaningIndex: number,
      exampleIndex: number,
      field: "example" | "translation",
      value: string,
    ) => {
      setMeanings((prev) =>
        prev.map((m, i) =>
          i === meaningIndex
            ? {
                ...m,
                examples: m.examples.map((e, ei) =>
                  ei === exampleIndex ? { ...e, [field]: value || null } : e,
                ),
              }
            : m,
        ),
      );
    },
    [],
  );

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
