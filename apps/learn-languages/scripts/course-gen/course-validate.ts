import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { LessonFile } from "./course-types";
import { lessonFileSchema } from "./course-types";

const SCRIPT_RANGES: Record<string, RegExp> = {
  Arabic: /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/,
  Cyrillic: /[\u0400-\u04FF]/,
  Devanagari: /[\u0900-\u097F]/,
  Hangul: /[\uAC00-\uD7AF\u1100-\u11FF]/,
  Latin: /[A-Za-z\u00C0-\u024F]/,
};

/** Letter-class regex for a script name (e.g. "Arabic"). Null if unknown. */
export function scriptLetterRange(script: string): RegExp | null {
  return SCRIPT_RANGES[script] ?? null;
}

export function validateScript(data: LessonFile, script: string): string | null {
  const regex = SCRIPT_RANGES[script];
  if (!regex) return null;
  const fields: string[] = [];
  if (data.article?.body && !regex.test(data.article.body)) fields.push("article.body");
  if (data.vocabulary?.items) {
    data.vocabulary.items.forEach((item, i) => {
      if (item.word && !regex.test(item.word)) fields.push(`vocab[${i}].word`);
      if (item.example && !regex.test(item.example)) fields.push(`vocab[${i}].example`);
    });
  }
  if (data.dialogue?.lines) {
    data.dialogue.lines.forEach((line, i) => {
      if (line.text && !regex.test(line.text)) fields.push(`dialogue[${i}].text`);
    });
  }
  return fields.length > 0 ? `以下字段未使用${script}字母: ${fields.slice(0, 5).join(", ")}` : null;
}

export function parseLesson(content: string): LessonFile | null {
  try {
    const raw = JSON.parse(content.startsWith("```") ? content.replace(/```(?:json)?\s*([\s\S]*?)```/, "$1").trim() : content);
    const result = lessonFileSchema.safeParse(raw);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function isLessonValid(filePath: string): boolean {
  if (!existsSync(filePath)) return false;
  try {
    const raw = JSON.parse(readFileSync(filePath, "utf8"));
    return lessonFileSchema.safeParse(raw).success;
  } catch {
    return false;
  }
}

export function findFewShotExample(dataDir: string, courseSlug: string): string | null {
  try {
    for (const dir of readdirSync(dataDir)) {
      if (dir === courseSlug || dir.startsWith("_")) continue;
      const metaPath = join(dataDir, dir, "meta.json");
      if (!existsSync(metaPath)) continue;
      const meta = JSON.parse(readFileSync(metaPath, "utf8"));
      const firstLesson = meta.chapters?.[0]?.lessons?.[0];
      if (!firstLesson?.file) continue;
      const lessonPath = join(dataDir, dir, firstLesson.file);
      if (!existsSync(lessonPath)) continue;
      const lesson = JSON.parse(readFileSync(lessonPath, "utf8"));
      const parts: string[] = ["## 质量参考（来自现有课程，请达到或超过此质量水平）"];
      if (lesson.article?.body) parts.push(`文章示例: ${lesson.article.body.slice(0, 200)}`);
      if (lesson.dialogue?.lines) parts.push(`对话示例: ${JSON.stringify(lesson.dialogue.lines.slice(0, 3))}`);
      if (lesson.vocabulary?.items) parts.push(`词汇示例: ${JSON.stringify(lesson.vocabulary.items.slice(0, 3))}`);
      if (lesson.grammar?.body) parts.push(`语法示例: ${lesson.grammar.body.slice(0, 300)}`);
      return parts.join("\n");
    }
  } catch {}
  return null;
}
