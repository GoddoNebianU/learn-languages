/**
 * Section-aware lesson IO. Every write is a merge that preserves every section
 * except the one being replaced, so a single section (e.g. vocabulary) can be
 * regenerated without touching the rest. This is the seam that lets
 * partial regeneration replace the historical all-or-nothing full-lesson write.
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
  data: LessonContent[K],
): void {
  const current: LessonFile = readLesson(path) ?? { title: "" };
  const next: LessonFile = { ...current, [section]: data };
  writeFileSync(path, JSON.stringify(next, null, 2) + "\n", "utf8");
}

export function listLessonsOrdered(courseDir: string): LessonRef[] {
  return [...loadManifest(courseDir).entries()].map(([id, path]) => ({ id, path }));
}
