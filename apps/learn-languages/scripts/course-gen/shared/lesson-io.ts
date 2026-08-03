/**
 * 分 section 的课时 IO。每次写入都是一次合并，保留除被替换 section 外的所有
 * section，这样单个 section（如 vocabulary）可以独立重新生成而不影响其余部分。
 * 这正是让"部分重新生成"取代历史上"全有或全无"整课写入的接缝。
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { lessonFileSchema, type LessonFile } from "../course-types";
import { loadManifest } from "../manifest";
import type { LessonContent } from "../../../src/modules/course/course-content-schemas";

export interface LessonRef {
  id: string;
  path: string;
}

export function readLesson(path: string): LessonFile | null {
  if (!existsSync(path)) return null;
  try {
    const parsed = lessonFileSchema.safeParse(JSON.parse(readFileSync(path, "utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function updateLessonSection<K extends keyof LessonContent>(
  path: string,
  section: K,
  data: LessonContent[K]
): void {
  const current: LessonFile = readLesson(path) ?? { title: "" };
  const next: LessonFile = { ...current, [section]: data };
  writeFileSync(path, JSON.stringify(next, null, 2) + "\n", "utf8");
}

export function listLessonsOrdered(courseDir: string): LessonRef[] {
  return [...loadManifest(courseDir).entries()].map(([id, path]) => ({ id, path }));
}
