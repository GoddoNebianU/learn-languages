import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import {
  lessonContentSchema,
  type LessonContent,
  type VocabularyItem,
} from "./course-content-schemas";

// ============================================
// Schemas
// ============================================

const lessonMetaSchema = z.object({
  id: z.string(),
  file: z.string(),
});

const chapterMetaSchema = z.object({
  id: z.string(),
  title: z.string(),
  lessons: z.array(lessonMetaSchema),
});

const courseMetaSchema = z.object({
  id: z.string(),
  course: z.object({
    title: z.string(),
    description: z.string(),
    language: z.string(),
    learnerLanguage: z.string(),
  }),
  chapters: z.array(chapterMetaSchema),
});

const lessonFileSchema = lessonContentSchema.extend({
  title: z.string(),
});

// ============================================
// Types
// ============================================

export type OfficialCourseSummary = {
  id: string;
  title: string;
  description: string;
  language: string;
  learnerLanguage: string;
  chapterCount: number;
};

export type OfficialChapter = {
  id: string;
  courseId: string;
  title: string;
  sortOrder: number;
};

export type OfficialChapterItemSummary = {
  id: string;
  chapterId: string;
  courseId: string;
  type: "LESSON";
  title: string;
  sortOrder: number;
};

export type OfficialChapterItem = OfficialChapterItemSummary & {
  content: LessonContent;
};

// ============================================
// Loader (server-side only — reads JSON from disk)
// ============================================

const DATA_DIR = join(process.cwd(), "src", "data", "courses");
const PUBLIC_DIR = join(process.cwd(), "public");

type ParsedCourseMeta = z.infer<typeof courseMetaSchema>;
type ParsedLessonFile = z.infer<typeof lessonFileSchema>;

const _metaCache = new Map<string, ParsedCourseMeta>();
const _lessonCache = new Map<string, ParsedLessonFile>();

function loadCourseMeta(courseId: string): ParsedCourseMeta | null {
  const cached = _metaCache.get(courseId);
  if (cached) return cached;

  try {
    const raw = readFileSync(join(DATA_DIR, courseId, "meta.json"), "utf8");
    const parsed = courseMetaSchema.parse(JSON.parse(raw));
    _metaCache.set(courseId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function loadLessonFile(
  courseId: string,
  file: string
): ParsedLessonFile | null {
  const cacheKey = `${courseId}/${file}`;
  const cached = _lessonCache.get(cacheKey);
  if (cached) return cached;

  try {
    const raw = readFileSync(join(DATA_DIR, courseId, file), "utf8");
    const parsed = lessonFileSchema.parse(JSON.parse(raw));
    _lessonCache.set(cacheKey, parsed);
    return parsed;
  } catch {
    return null;
  }
}

let _courseSlugs: string[] | null = null;

function getCourseSlugs(): string[] {
  if (_courseSlugs) return _courseSlugs;
  try {
    _courseSlugs = readdirSync(DATA_DIR, { withFileTypes: true })
      .filter((e) => e.isDirectory() && existsSync(join(DATA_DIR, e.name, "meta.json")))
      .map((e) => e.name);
  } catch {
    _courseSlugs = [];
  }
  return _courseSlugs;
}

/** Returns summaries of all official courses. */
export function getAllCourses(): OfficialCourseSummary[] {
  return getCourseSlugs().flatMap((slug) => {
    const meta = loadCourseMeta(slug);
    if (!meta) return [];
    return [
      {
        id: meta.id,
        title: meta.course.title,
        description: meta.course.description,
        language: meta.course.language,
        learnerLanguage: meta.course.learnerLanguage,
        chapterCount: meta.chapters.length,
      },
    ];
  });
}

/** Returns a single course summary, or null if not found. */
export function getCourse(courseId: string): OfficialCourseSummary | null {
  const meta = loadCourseMeta(courseId);
  if (!meta) return null;
  return {
    id: meta.id,
    title: meta.course.title,
    description: meta.course.description,
    language: meta.course.language,
    learnerLanguage: meta.course.learnerLanguage,
    chapterCount: meta.chapters.length,
  };
}

/** Returns all chapters for a course, ordered by their position in meta.json. */
export function getChapters(courseId: string): OfficialChapter[] {
  const meta = loadCourseMeta(courseId);
  if (!meta) return [];
  return meta.chapters.map((ch, i) => ({
    id: ch.id,
    courseId: meta.id,
    title: ch.title,
    sortOrder: i,
  }));
}

/** Returns lightweight item summaries for a chapter (no content JSON). */
export function getChapterItems(
  courseId: string,
  chapterId: string
): OfficialChapterItemSummary[] {
  const meta = loadCourseMeta(courseId);
  if (!meta) return [];
  const chapter = meta.chapters.find((ch) => ch.id === chapterId);
  if (!chapter) return [];

  return chapter.lessons.map((lesson, i) => {
    const file = loadLessonFile(courseId, lesson.file);
    return {
      id: lesson.id,
      chapterId: chapter.id,
      courseId: meta.id,
      type: "LESSON" as const,
      title: file?.title ?? lesson.id,
      sortOrder: i,
    };
  });
}

const ILLUSTRATION_TARGETS = ["dialogue", "article"] as const;

function computeIllustration(
  courseId: string,
  lessonId: string,
  lessonTitle: string,
): LessonContent["illustration"] {
  const result: NonNullable<LessonContent["illustration"]> = {};
  for (const target of ILLUSTRATION_TARGETS) {
    const relPath = `courses/${courseId}/illustrations/${lessonId}-${target}.png`;
    if (existsSync(join(PUBLIC_DIR, relPath))) {
      result[target] = {
        path: `/${relPath}`,
        alt: `Illustration for ${target}: ${lessonTitle}`,
      };
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/** Returns full chapter item detail including lesson content. */
export function getChapterItem(
  courseId: string,
  itemId: string
): OfficialChapterItem | null {
  const meta = loadCourseMeta(courseId);
  if (!meta) return null;

  for (let ci = 0; ci < meta.chapters.length; ci++) {
    const chapter = meta.chapters[ci];
    const li = chapter.lessons.findIndex((l) => l.id === itemId);
    if (li === -1) continue;

    const lesson = chapter.lessons[li];
    const file = loadLessonFile(courseId, lesson.file);
    if (!file) return null;

    return {
      id: lesson.id,
      chapterId: chapter.id,
      courseId: meta.id,
      type: "LESSON" as const,
      title: file.title,
      sortOrder: li,
      content: {
        article: file.article,
        dialogue: file.dialogue,
        vocabulary: file.vocabulary,
        grammar: file.grammar,
        exercises: file.exercises,
        illustration: computeIllustration(meta.id, lesson.id, file.title),
      },
    };
  }
  return null;
}

/** Finds the course+chapter that contains a given lesson item ID. */
export function findItemLocation(
  itemId: string
): { courseId: string; chapterId: string } | null {
  for (const slug of getCourseSlugs()) {
    const meta = loadCourseMeta(slug);
    if (!meta) continue;
    for (const chapter of meta.chapters) {
      if (chapter.lessons.some((l) => l.id === itemId)) {
        return { courseId: meta.id, chapterId: chapter.id };
      }
    }
  }
  return null;
}

/** Searches official courses by title or description. */
export function searchCourses(query: string): OfficialCourseSummary[] {
  const q = query.toLowerCase();
  return getAllCourses().filter(
    (c) =>
      c.title.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q)
  );
}

/**
 * Loads all vocabulary items from every lesson in a chapter, merged and
 * deduplicated by normalized word (trim + lowercase). First occurrence wins.
 * Returns an empty array if the course or chapter is not found.
 */
export function getChapterVocabulary(
  courseId: string,
  chapterId: string
): VocabularyItem[] {
  const meta = loadCourseMeta(courseId);
  if (!meta) return [];
  const chapter = meta.chapters.find((ch) => ch.id === chapterId);
  if (!chapter) return [];

  const seen = new Set<string>();
  const merged: VocabularyItem[] = [];
  for (const lesson of chapter.lessons) {
    const file = loadLessonFile(courseId, lesson.file);
    const items = file?.vocabulary?.items ?? [];
    for (const item of items) {
      const key = item.word.trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
  }
  return merged;
}
