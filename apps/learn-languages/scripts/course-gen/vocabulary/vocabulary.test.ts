import { describe, expect, it } from "vitest";
import type { LessonFile } from "../course-types";
import { extractSurfaceTokens, tokenize } from "./extract";
import { buildVocabulary } from "./build";
import { pickExamples } from "./examples";
import { LemmaStore, lemmasOfVocabulary } from "./lemma-store";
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
      { speaker: "B", sentences: ["ئالما كۆردۈم."], translation: "我看到了苹果。", gender: "male" },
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
    // shared surface "ئالما" appears in both article and dialogue but is deduped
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
    expect(buildVocabulary(withEmpty as LemmatizedToken[], new Set())).toEqual([]);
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
    // "بار" must NOT match inside "بازارغا" (different whole word)
    const candidates: VocabularyCandidate[] = [{ lemma: "بار", pos: "动词", surfaces: ["بار"] }];
    const anchored = pickExamples(candidates, lesson());
    expect(anchored[0].exampleText).toBeUndefined();
  });

  it("leaves exampleText undefined when no span contains any surface form", () => {
    const candidates: VocabularyCandidate[] = [{ lemma: "يوق", pos: "动词", surfaces: ["يوق"] }];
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
    expect([...store.snapshot()].sort()).toEqual(["كۆر", "بازار", "ئالما"].sort());
  });

  it("lemmasOfVocabulary extracts word field from a lesson", () => {
    const l = lesson({ vocabulary: { items: [{ word: "ئالما", translation: "苹果" }] } });
    expect(lemmasOfVocabulary(l)).toEqual(["ئالما"]);
  });

  it("lemmasOfVocabulary tolerates missing vocabulary", () => {
    expect(lemmasOfVocabulary({})).toEqual([]);
  });
});
