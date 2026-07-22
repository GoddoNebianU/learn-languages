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
});
