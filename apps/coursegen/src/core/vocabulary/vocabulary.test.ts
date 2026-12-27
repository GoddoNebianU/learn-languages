import { describe, expect, it } from "bun:test";
import type { LessonFile } from "@lernu/course/lesson";
import { extractSurfaceTokens, tokenize } from "./extract";
import { buildVocabulary } from "./build";
import { pickExamples } from "./examples";
import { LemmaStore, lemmasOfVocabulary } from "./lemma-store";
import { chunkBalanced, unwrapJsonArray } from "../text";
import type { LemmatizedToken, VocabularyCandidate } from "./types";

const lesson = (overrides: Partial<LessonFile> = {}): LessonFile => ({
  title: "t",
  article: {
    paragraphs: [["بۈگۈن بازارغا باردىم.", "ئالما كۆردۈم."]],
    translation: "x",
    gender: "male",
  },
  dialogue: {
    lines: [
      {
        speaker: "A",
        sentences: ["نېمە كۆردۈڭ؟"],
        translation: "你看到了什么？",
        gender: "female",
      },
      {
        speaker: "B",
        sentences: ["ئالما كۆردۈم."],
        translation: "我看到了苹果。",
        gender: "male",
      },
    ],
  },
  ...overrides,
});

describe("extractSurfaceTokens", () => {
  it("strips leading/trailing punctuation and dedupes across article + dialogue", () => {
    const tokens = extractSurfaceTokens(lesson());
    expect(tokens).toContain("بازارغا");
    expect(tokens).toContain("باردىم");
    expect(tokens).toContain("نېمە");
    expect(tokens).not.toContain("باردىم.");
    expect(tokens).not.toContain("كۆردۈڭ؟");
    // 共同词形 "ئالما" 同时出现在 article 和 dialogue 中，但会被去重
    expect(tokens.filter((t) => t === "ئالما")).toHaveLength(1);
  });

  it("returns empty for a lesson with no article or dialogue", () => {
    expect(extractSurfaceTokens({})).toEqual([]);
  });
});

describe("tokenize", () => {
  it("keeps inner punctuation but trims edges", () => {
    expect(tokenize("Hello, world!")).toEqual(["Hello", "world"]);
  });
  it("drops pure-punctuation and numeric-only tokens lacking a letter", () => {
    expect(tokenize("... 123 !!")).toEqual([]);
  });
});

describe("buildVocabulary", () => {
  const tokens: LemmatizedToken[] = [
    { surface: "كۆردۈم", lemma: "كۆر", pos: "动词" },
    { surface: "كۆردۈڭ", lemma: "كۆر", pos: "动词" },
    { surface: "ئالما", lemma: "ئالما", pos: "名词" },
    { surface: "بازارغا", lemma: "بازار", pos: "名词" },
  ];

  it("groups inflected surface forms under one lemma", () => {
    const result = buildVocabulary(tokens, new Set());
    const see = result.find((c) => c.lemma === "كۆر");
    expect(see?.surfaces).toEqual(["كۆردۈم", "كۆردۈڭ"]);
  });

  it("excludes lemmas already present in prior lessons", () => {
    const result = buildVocabulary(tokens, new Set(["ئالما"]));
    expect(result.map((c) => c.lemma)).not.toContain("ئالما");
    expect(result.map((c) => c.lemma)).toContain("بازار");
  });

  it("skips entries with an empty lemma", () => {
    const withEmpty = [{ surface: "x", lemma: "", pos: "" }];
    expect(buildVocabulary(withEmpty as LemmatizedToken[], new Set())).toEqual(
      [],
    );
  });
});

describe("pickExamples", () => {
  it("anchors a dialogue line with its paired translation over article", () => {
    const candidates: VocabularyCandidate[] = [
      { lemma: "كۆر", pos: "动词", surfaces: ["كۆردۈم", "كۆردۈڭ"] },
    ];
    const anchored = pickExamples(candidates, lesson());
    expect(anchored[0].exampleText).toContain("كۆردۈڭ");
    expect(anchored[0].exampleTranslation).toBe("你看到了什么？");
  });

  it("matches whole words only, not substrings", () => {
    // "بار" 不得匹配到 "بازارغا" 内部（不同的整词）
    const candidates: VocabularyCandidate[] = [
      { lemma: "بار", pos: "动词", surfaces: ["بار"] },
    ];
    const anchored = pickExamples(candidates, lesson());
    expect(anchored[0].exampleText).toBeUndefined();
  });

  it("leaves exampleText undefined when no span contains any surface form", () => {
    const candidates: VocabularyCandidate[] = [
      { lemma: "يوق", pos: "动词", surfaces: ["يوق"] },
    ];
    const anchored = pickExamples(candidates, lesson());
    expect(anchored[0].exampleText).toBeUndefined();
    expect(anchored[0].exampleTranslation).toBeUndefined();
  });
});

describe("LemmaStore", () => {
  it("accumulates lemmas and exposes an immutable snapshot", () => {
    const store = new LemmaStore();
    store.addLemmas(["كۆر", "ئالما"]);
    store.addLemmas(["ئالما", "بازار"]);
    expect(store.size).toBe(3);
    expect([...store.snapshot()].sort()).toEqual(
      ["كۆر", "بازار", "ئالما"].sort(),
    );
  });

  it("lemmasOfVocabulary extracts word field from a lesson", () => {
    const l = lesson({
      vocabulary: { items: [{ word: "ئالما", translation: "苹果" }] },
    });
    expect(lemmasOfVocabulary(l)).toEqual(["ئالما"]);
  });

  it("lemmasOfVocabulary tolerates missing vocabulary", () => {
    expect(lemmasOfVocabulary({})).toEqual([]);
  });
});

describe("unwrapJsonArray", () => {
  it("passes arrays through", () => {
    expect(unwrapJsonArray([{ a: 1 }])).toEqual([{ a: 1 }]);
  });

  it("extracts the array from an object wrapper", () => {
    expect(unwrapJsonArray({ lemmas: [{ a: 1 }, { a: 2 }] })).toEqual([
      { a: 1 },
      { a: 2 },
    ]);
  });

  it("returns non-array-bearing input unchanged for zod to reject", () => {
    expect(unwrapJsonArray({ error: "no array here" })).toEqual({
      error: "no array here",
    });
    expect(unwrapJsonArray("str")).toBe("str");
    expect(unwrapJsonArray(null)).toBe(null);
  });
});

describe("chunkBalanced", () => {
  it("merges a 1-element tail into the previous batch (l02 degenerate-batch regression)", () => {
    const items = Array.from({ length: 61 }, (_, i) => i);
    const batches = chunkBalanced(items, 12);
    expect(batches.map((b) => b.length)).toEqual([12, 12, 12, 12, 13]);
    expect(batches.flat()).toEqual(items);
  });

  it("keeps even splits and single batches untouched", () => {
    expect(chunkBalanced([1, 2, 3, 4], 2)).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(chunkBalanced([1, 2], 5)).toEqual([[1, 2]]);
    expect(chunkBalanced([1], 5)).toEqual([[1]]);
  });
});
