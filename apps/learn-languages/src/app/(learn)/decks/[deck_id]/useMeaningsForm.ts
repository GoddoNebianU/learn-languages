"use client";

import { useState } from "react";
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
 * 编辑卡片释义/例句列表的共享 state + handlers。
 * AddCardModal 和 EditCardModal 共用，避免重复约 6 个操作函数
 * 及 MeaningWithId/ExampleWithId 类型。
 *
 * 基于索引的签名与原本的内联实现一致，使调用方（以及共享的 MeaningsEditor）
 * 可直接使用位置下标。
 */
export function useMeaningsForm(initialMeanings?: MeaningWithId[]) {
  const [meanings, setMeanings] = useState<MeaningWithId[]>(initialMeanings ?? [createMeaning()]);

  const addMeaning = () => {
    setMeanings((prev) => [...prev, createMeaning()]);
  };

  const removeMeaning = (index: number) => {
    setMeanings((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const updateMeaning = (index: number, field: "partOfSpeech" | "definition", value: string) => {
    setMeanings((prev) => prev.map((m, i) => (i === index ? { ...m, [field]: value || null } : m)));
  };

  const addExample = (meaningIndex: number) => {
    setMeanings((prev) =>
      prev.map((m, i) =>
        i === meaningIndex ? { ...m, examples: [...m.examples, createExample()] } : m
      )
    );
  };

  const removeExample = (meaningIndex: number, exampleIndex: number) => {
    setMeanings((prev) =>
      prev.map((m, i) =>
        i === meaningIndex
          ? { ...m, examples: m.examples.filter((_, ei) => ei !== exampleIndex) }
          : m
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
      prev.map((m, i) =>
        i === meaningIndex
          ? {
              ...m,
              examples: m.examples.map((e, ei) =>
                ei === exampleIndex ? { ...e, [field]: value || null } : e
              ),
            }
          : m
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
