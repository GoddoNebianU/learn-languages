import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { LessonFile } from "./course-types";
import { lessonFileSchema } from "./course-types";

export function parseLesson(content: string): LessonFile | null {
  try {
    const raw = JSON.parse(
      content.startsWith("```")
        ? content.replace(/```(?:json)?\s*([\s\S]*?)```/, "$1").trim()
        : content
    );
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
      if (lesson.article?.paragraphs) {
        const flat = lesson.article.paragraphs.map((p: string[]) => p.join(" ")).join("\n\n");
        parts.push(`文章示例: ${flat.slice(0, 200)}`);
      }
      if (lesson.dialogue?.lines)
        parts.push(`对话示例: ${JSON.stringify(lesson.dialogue.lines.slice(0, 3))}`);
      if (lesson.vocabulary?.items)
        parts.push(`词汇示例: ${JSON.stringify(lesson.vocabulary.items.slice(0, 3))}`);
      if (lesson.grammar?.body) parts.push(`语法示例: ${lesson.grammar.body.slice(0, 300)}`);
      return parts.join("\n");
    }
  } catch {
    // 启发式检索 few-shot 样本：解析/读取失败时返回 null，调用方降级到无示例 prompt。
  }
  return null;
}
