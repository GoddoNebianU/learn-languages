import { coursesDir } from "@/paths";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { syllabusSchema, type Syllabus } from "@lernu/course/syllabus";
import {
  lessonFileSchema,
  type LessonFile,
  type LessonContent,
  type VocabularyItem,
} from "@lernu/course/lesson";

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
// 加载器（仅服务端——从磁盘读取 JSON）
// ============================================

export function illustrationFile(course: string, name: string) {
  if (
    !getCourseSlugs().includes(course) ||
    !/^[a-zA-Z0-9_-]+-(article|dialogue)\.png$/.test(name)
  )
    return null;
  const file = join(coursesDir, course, "illustrations", name);
  return existsSync(file) ? file : null;
}

const _metaCache = new Map<string, Syllabus>();
const _lessonCache = new Map<string, LessonFile>();

function loadCourseMeta(courseId: string): Syllabus | null {
  if (!getCourseSlugs().includes(courseId)) return null;
  const cached = _metaCache.get(courseId);
  if (cached) return cached;

  try {
    const raw = readFileSync(
      join(coursesDir, courseId, "syllabus.json"),
      "utf8",
    );
    const parsed = syllabusSchema.parse(JSON.parse(raw));
    if (parsed.id !== courseId) return null;
    _metaCache.set(courseId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function loadLessonFile(courseId: string, file: string): LessonFile | null {
  if (!getCourseSlugs().includes(courseId)) return null;
  if (!file || file.includes("/") || file.includes("\\") || file.includes(".."))
    return null;
  const cacheKey = `${courseId}/${file}`;
  const cached = _lessonCache.get(cacheKey);
  if (cached) return cached;

  try {
    const raw = readFileSync(
      join(coursesDir, courseId, "lessons", file),
      "utf8",
    );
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
    _courseSlugs = readdirSync(coursesDir, { withFileTypes: true })
      .filter(
        (e) =>
          e.isDirectory() &&
          existsSync(join(coursesDir, e.name, "syllabus.json")),
      )
      .map((e) => e.name);
  } catch {
    _courseSlugs = [];
  }
  return _courseSlugs;
}

/** 返回所有官方课程的摘要。 */
export function getAllCourses(): OfficialCourseSummary[] {
  return getCourseSlugs()
    .map(getCourse)
    .filter((course) => course !== null);
}

/** 返回单个课程摘要，未找到则返回 null。 */
export function getCourse(courseId: string): OfficialCourseSummary | null {
  const meta = loadCourseMeta(courseId);
  if (!meta) return null;
  return {
    id: meta.id,
    ...meta.course,
    chapterCount: meta.chapters.length,
  };
}

/** 返回某课程的所有章节，按其在 syllabus.json 中的顺序排列。 */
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

/** 返回某章节的轻量条目摘要（不含内容 JSON）。 */
export function getChapterItems(
  courseId: string,
  chapterId: string,
): OfficialChapterItemSummary[] {
  const meta = loadCourseMeta(courseId);
  if (!meta) return [];
  const chapter = meta.chapters.find((ch) => ch.id === chapterId);
  if (!chapter) return [];

  return chapter.lessons.map((lesson, i) => {
    const file = loadLessonFile(courseId, `${lesson.id}.json`);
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
    if (illustrationFile(courseId, `${lessonId}-${target}.png`)) {
      result[target] = {
        path: `/api/lang/${relPath}`,
        alt: `Illustration for ${target}: ${lessonTitle}`,
      };
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/** 返回完整的章节条目详情，包含课时内容。 */
export function getChapterItem(
  courseId: string,
  itemId: string,
): OfficialChapterItem | null {
  const meta = loadCourseMeta(courseId);
  if (!meta) return null;

  for (const chapter of meta.chapters) {
    const li = chapter.lessons.findIndex((l) => l.id === itemId);
    if (li === -1) continue;

    const lesson = chapter.lessons[li];
    if (!lesson) continue;
    const file = loadLessonFile(courseId, `${lesson.id}.json`);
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

/** 按标题或描述搜索官方课程。 */
export function searchCourses(query: string): OfficialCourseSummary[] {
  const q = query.toLowerCase();
  return getAllCourses().filter(
    (c) =>
      c.title.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q),
  );
}

/**
 * 从某章节的每节课加载全部词汇条目，按归一化后的词（trim + lowercase）合并去重。
 * 首次出现的优先。课程或章节未找到时返回空数组。
 */
export function getChapterVocabulary(
  courseId: string,
  chapterId: string,
): VocabularyItem[] {
  const meta = loadCourseMeta(courseId);
  if (!meta) return [];
  const chapter = meta.chapters.find((ch) => ch.id === chapterId);
  if (!chapter) return [];

  const seen = new Set<string>();
  const merged: VocabularyItem[] = [];
  for (const lesson of chapter.lessons) {
    const file = loadLessonFile(courseId, `${lesson.id}.json`);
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
