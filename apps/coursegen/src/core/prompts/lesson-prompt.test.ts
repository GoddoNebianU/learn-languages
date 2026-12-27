import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { syllabusSchema } from "@lernu/course/syllabus";
import { buildLessonPromptParts } from "./lesson-prompt";

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadFixtureSyllabus() {
  const raw = JSON.parse(
    readFileSync(
      join(__dirname, "__fixtures__", "syllabus.uyghur2.json"),
      "utf8",
    ),
  );
  return syllabusSchema.parse(raw);
}

describe("buildLessonPromptParts — cache-stability contract", () => {
  const syllabus = loadFixtureSyllabus();

  it("returns byte-identical `system` across different lessons in the same course", () => {
    const a = buildLessonPromptParts(syllabus, 0, 0, null, undefined);
    const b = buildLessonPromptParts(syllabus, 0, 1, null, undefined);
    const c = buildLessonPromptParts(syllabus, 1, 2, null, undefined);

    expect(a.system).toBe(b.system);
    expect(b.system).toBe(c.system);
  });

  it("returns byte-identical `system` across retries of the same lesson (with feedback)", () => {
    const first = buildLessonPromptParts(syllabus, 0, 0, null, undefined);
    const retry = buildLessonPromptParts(
      syllabus,
      0,
      0,
      null,
      "上次输出 JSON 解析失败",
    );

    expect(first.system).toBe(retry.system);
    expect(retry.user).toContain("上次输出 JSON 解析失败");
  });

  it("keeps the system prompt stable for a fixed few-shot example", () => {
    const without = buildLessonPromptParts(syllabus, 0, 0, null, undefined);
    const withFewShot = buildLessonPromptParts(
      syllabus,
      0,
      0,
      "## 质量参考\n示例文章: ...",
      undefined,
    );

    // few-shot 会改变 system content，但其本身在各课之间是稳定的
    const withFewShotAgain = buildLessonPromptParts(
      syllabus,
      1,
      1,
      "## 质量参考\n示例文章: ...",
      undefined,
    );
    expect(withFewShot.system).toBe(withFewShotAgain.system);
    expect(without.system).not.toBe(withFewShot.system);
  });

  it("produces lesson-specific `user` content (different per lesson)", () => {
    const a = buildLessonPromptParts(syllabus, 0, 0, null, undefined);
    const b = buildLessonPromptParts(syllabus, 0, 1, null, undefined);

    expect(a.user).not.toBe(b.user);
    expect(a.user).toContain(syllabus.chapters[0].lessons[0].title);
    expect(b.user).toContain(syllabus.chapters[0].lessons[1].title);
  });

  it("includes previous-lesson context in `user` for non-first lessons", () => {
    const first = buildLessonPromptParts(syllabus, 0, 0, null, undefined);
    const later = buildLessonPromptParts(syllabus, 1, 0, null, undefined);

    expect(first.user).toContain("本课为课程第一课");
    expect(later.user).toContain(syllabus.chapters[0].lessons[0].title);
  });
});
