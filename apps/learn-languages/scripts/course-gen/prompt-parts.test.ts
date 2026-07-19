import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { syllabusSchema } from "./course-types";
import { buildLessonPromptParts } from "./course-prompt";

const DATA_DIR = join(process.cwd(), "src", "data", "courses");

function loadSyllabus(slug: string) {
  const raw = JSON.parse(readFileSync(join(DATA_DIR, slug, "syllabus.json"), "utf8"));
  if (Array.isArray(raw.chapterFiles) && !Array.isArray(raw.chapters)) {
    raw.chapters = raw.chapterFiles.map((rel: string) =>
      JSON.parse(readFileSync(join(DATA_DIR, slug, rel), "utf8")),
    );
    delete raw.chapterFiles;
  }
  return syllabusSchema.parse(raw);
}

describe("buildLessonPromptParts — cache-stability contract", () => {
  const syllabus = loadSyllabus("uyghur2");

  it("returns byte-identical `system` across different lessons in the same course", () => {
    const a = buildLessonPromptParts(syllabus, 0, 0, null, undefined);
    const b = buildLessonPromptParts(syllabus, 0, 1, null, undefined);
    const c = buildLessonPromptParts(syllabus, 5, 2, null, undefined);

    expect(a.system).toBe(b.system);
    expect(b.system).toBe(c.system);
  });

  it("returns byte-identical `system` across retries of the same lesson (with feedback)", () => {
    const first = buildLessonPromptParts(syllabus, 0, 0, null, undefined);
    const retry = buildLessonPromptParts(syllabus, 0, 0, null, "上次输出 JSON 解析失败");

    expect(first.system).toBe(retry.system);
    expect(retry.user).toContain("上次输出 JSON 解析失败");
  });

  it("returns byte-identical `system` regardless of few-shot presence", () => {
    const without = buildLessonPromptParts(syllabus, 0, 0, null, undefined);
    const withFewShot = buildLessonPromptParts(
      syllabus,
      0,
      0,
      "## 质量参考\n示例文章: ...",
      undefined,
    );

    // few-shot changes the system content but is itself stable across lessons
    const withFewShotAgain = buildLessonPromptParts(
      syllabus,
      3,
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
