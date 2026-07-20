import { describe, it, expect } from "vitest";
import { stripIpaBrackets, formatIpaDisplay } from "./string";

describe("stripIpaBrackets", () => {
  it("strips slash-wrapped IPA", () => {
    expect(stripIpaBrackets("/ˈtʃao/")).toBe("ˈtʃao");
  });

  it("strips square-bracket-wrapped IPA", () => {
    expect(stripIpaBrackets("[ˈtʃao]")).toBe("ˈtʃao");
  });

  it("strips backslash-wrapped IPA", () => {
    expect(stripIpaBrackets("\\ˈtʃao\\")).toBe("ˈtʃao");
  });

  it("strips mixed and repeated boundary chars", () => {
    expect(stripIpaBrackets("/[\\ˈtʃao]/]")).toBe("ˈtʃao");
  });

  it("leaves inner slashes / brackets untouched", () => {
    expect(stripIpaBrackets("[a/b]")).toBe("a/b");
  });

  it("trims surrounding whitespace first", () => {
    expect(stripIpaBrackets("  /ˈtʃao/  ")).toBe("ˈtʃao");
  });

  it("returns empty string for already-clean empty input", () => {
    expect(stripIpaBrackets("")).toBe("");
  });
});

describe("formatIpaDisplay", () => {
  it("wraps a bare IPA in square brackets", () => {
    expect(formatIpaDisplay("ˈtʃao")).toBe("[ˈtʃao]");
  });

  it("normalizes slash-wrapped input to square brackets", () => {
    expect(formatIpaDisplay("/ˈtʃao/")).toBe("[ˈtʃao]");
  });

  it("normalizes already-bracketed input (idempotent)", () => {
    expect(formatIpaDisplay("[ˈtʃao]")).toBe("[ˈtʃao]");
  });

  it("handles mixed / repeated boundary chars", () => {
    expect(formatIpaDisplay("/[\\ˈtʃao]/]")).toBe("[ˈtʃao]");
  });

  it("returns empty string for null / undefined / empty", () => {
    expect(formatIpaDisplay(null)).toBe("");
    expect(formatIpaDisplay(undefined)).toBe("");
    expect(formatIpaDisplay("")).toBe("");
    expect(formatIpaDisplay("   ")).toBe("");
  });
});
