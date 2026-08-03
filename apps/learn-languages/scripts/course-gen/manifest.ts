import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

/**
 * 课程清单解析。
 *
 * meta.json 是哪个文件持有哪个课时的唯一真相来源。消费方（插图、
 * few-shot 等）必须通过此处解析课时路径，而不是自行重建文件名——
 * 正是这种耦合曾经让损坏的目标语言文字泄漏进文件系统标识符。
 */

interface MetaLesson {
  id: string;
  file: string;
}

interface MetaChapter {
  id: string;
  lessons: MetaLesson[];
}

interface MetaFile {
  id: string;
  chapters: MetaChapter[];
}

export function loadManifest(courseDir: string): Map<string, string> {
  const metaPath = join(courseDir, "meta.json");
  if (!existsSync(metaPath)) return new Map();
  const meta = JSON.parse(readFileSync(metaPath, "utf8")) as MetaFile;
  const map = new Map<string, string>();
  for (const ch of meta.chapters ?? []) {
    for (const l of ch.lessons ?? []) map.set(l.id, join(courseDir, l.file));
  }
  return map;
}

/** 按 id 解析单个课时的绝对路径，不存在则返回 null。 */
export function resolveLessonPath(courseDir: string, lessonId: string): string | null {
  return loadManifest(courseDir).get(lessonId) ?? null;
}
