import { describe, it, expect } from "vitest";
import { splitSentences } from "./split-sentences";

describe("splitSentences", () => {
  it("splits Latin text on period", () => {
    expect(splitSentences("Hello world. Foo bar.")).toEqual(["Hello world.", "Foo bar."]);
  });

  it("splits on ? and !", () => {
    expect(splitSentences("What? Yes!")).toEqual(["What?", "Yes!"]);
  });

  it("keeps consecutive punctuation as one sentence end", () => {
    expect(splitSentences("Wait!!! OK.")).toEqual(["Wait!!!", "OK."]);
  });

  it("handles trailing text without punctuation", () => {
    expect(splitSentences("Hello. World")).toEqual(["Hello.", "World"]);
  });

  it("returns whole text when no sentence-ending punctuation", () => {
    expect(splitSentences("just a phrase")).toEqual(["just a phrase"]);
  });

  it("returns empty array for empty/whitespace input", () => {
    expect(splitSentences("")).toEqual([]);
    expect(splitSentences("   ")).toEqual([]);
  });

  it("trims whitespace around sentences", () => {
    expect(splitSentences("  Hello.  World.  ")).toEqual(["Hello.", "World."]);
  });

  it("splits Chinese text on 。！？", () => {
    expect(splitSentences("你好。世界！再见？")).toEqual(["你好。", "世界！", "再见？"]);
  });

  it("splits Uyghur/Arabic text on ؟", () => {
    expect(splitSentences("ياخشىمۇسىز؟ مەن ياخشى.")).toEqual(["ياخشىمۇسىز؟", "مەن ياخشى."]);
  });

  it("handles mixed scripts", () => {
    expect(splitSentences("Hello. 你好。")).toEqual(["Hello.", "你好。"]);
  });

  it("does not split on terminators inside «» guillemets", () => {
    expect(splitSentences("ئەلى: «ياخشىمۇسىز، مەريەم!» دەيدۇ. مەريەم جاۋاب بەردى.")).toEqual([
      "ئەلى: «ياخشىمۇسىز، مەريەم!» دەيدۇ.",
      "مەريەم جاۋاب بەردى.",
    ]);
  });

  it("does not split on terminators inside curly single quotes", () => {
    expect(splitSentences("Marco dice: \u2018Ciao, sono Marco.\u2019 Lucia risponde.")).toEqual([
      "Marco dice: \u2018Ciao, sono Marco.\u2019 Lucia risponde.",
    ]);
  });

  it("does not split on terminators inside curly double quotes", () => {
    expect(splitSentences("She said \u201CWait!\u201D and left. Then returned.")).toEqual([
      "She said \u201CWait!\u201D and left.",
      "Then returned.",
    ]);
  });

  it("does not split inside ASCII single-quoted dialogue", () => {
    expect(splitSentences("Marco dice: 'Ciao, sono Marco.' Lucia risponde.")).toEqual([
      "Marco dice: 'Ciao, sono Marco.' Lucia risponde.",
    ]);
  });

  it("treats apostrophes inside words (l'amico) as non-quotes", () => {
    expect(splitSentences("Vedo l'amico. È gentile.")).toEqual(["Vedo l'amico.", "È gentile."]);
  });
});
