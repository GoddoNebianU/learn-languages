/// <reference types="bun" />
import { expect, test } from "bun:test";
import { getSafeRedirectPath } from "./safe-redirect";

test("login preserves local destinations and rejects non-local paths", () => {
  expect(getSafeRedirectPath("/courses?lang=fr")).toBe("/courses?lang=fr");
  for (const target of [
    "//example.org",
    "https://example.org",
    "/\\example.org",
    "/%2Fexample.org",
    "/%",
  ]) {
    expect(getSafeRedirectPath(target)).toBeNull();
  }
});
