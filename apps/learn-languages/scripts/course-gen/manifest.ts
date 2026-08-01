import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Course manifest resolution.
 *
 * meta.json is the single source of truth for which file holds which lesson.
 * Consumers (illustrations, few-shot, etc.) MUST resolve lesson paths through
 * here rather than reconstructing filenames — that coupling is what previously
 * let broken target-language text leak into filesystem identifiers.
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

/** Resolve a single lesson's absolute path by id, or null if absent. */
export function resolveLessonPath(courseDir: string, lessonId: string): string | null {
  return loadManifest(courseDir).get(lessonId) ?? null;
}
