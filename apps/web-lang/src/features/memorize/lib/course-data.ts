/**
 * Course-data readers for memorize-by-course mode.
 *
 * The content endpoints return narrow envelopes without shared types in the
 * Vite app, so every payload is Zod-validated before use (untrusted JSON).
 */
import { z } from "zod";

import { fetchChapterVocabulary, fetchChapters, fetchCourse, fetchLessonItem } from "@/lib/api";

export const vocabularyItemSchema = z.object({
  word: z.string(),
  pronunciation: z.string().optional(),
  translation: z.string(),
  partOfSpeech: z.string().optional(),
  example: z.string().optional(),
  exampleTranslation: z.string().optional(),
});

export type VocabularyItem = z.infer<typeof vocabularyItemSchema>;

const courseSchema = z.object({
  course: z.object({
    id: z.string(),
    title: z.string(),
    description: z.string(),
    language: z.string(),
    learnerLanguage: z.string(),
  }),
});

const chaptersSchema = z.object({
  chapters: z.array(
    z.object({
      id: z.string(),
      courseId: z.string(),
      title: z.string(),
      sortOrder: z.number(),
    })
  ),
});

const lessonItemSchema = z.object({
  item: z.object({
    id: z.string(),
    chapterId: z.string(),
    courseId: z.string(),
    title: z.string(),
    content: z.object({
      vocabulary: z.object({ items: z.array(vocabularyItemSchema) }).optional(),
    }),
  }),
});

const chapterVocabularySchema = z.object({ vocabulary: z.array(vocabularyItemSchema) });

export interface MemorizeCourse {
  id: string;
  title: string;
  description: string;
  language: string;
  learnerLanguage: string;
}

export async function loadCourse(courseId: string): Promise<MemorizeCourse | null> {
  try {
    const parsed = courseSchema.safeParse(await fetchCourse(courseId));
    return parsed.success ? parsed.data.course : null;
  } catch {
    return null;
  }
}

export async function loadChapter(
  courseId: string,
  chapterId: string
): Promise<{ id: string; title: string } | null> {
  try {
    const parsed = chaptersSchema.safeParse(await fetchChapters(courseId));
    if (!parsed.success) return null;
    const chapter = parsed.data.chapters.find((entry) => entry.id === chapterId);
    return chapter ? { id: chapter.id, title: chapter.title } : null;
  } catch {
    return null;
  }
}

export async function loadLessonVocabulary(
  courseId: string,
  lessonId: string
): Promise<{ title: string; items: VocabularyItem[] } | null> {
  try {
    const parsed = lessonItemSchema.safeParse(await fetchLessonItem(courseId, lessonId));
    if (!parsed.success) return null;
    return {
      title: parsed.data.item.title,
      items: parsed.data.item.content.vocabulary?.items ?? [],
    };
  } catch {
    return null;
  }
}

export async function loadChapterVocabulary(
  courseId: string,
  chapterId: string
): Promise<VocabularyItem[] | null> {
  try {
    const parsed = chapterVocabularySchema.safeParse(
      await fetchChapterVocabulary(courseId, chapterId)
    );
    return parsed.success ? parsed.data.vocabulary : null;
  } catch {
    return null;
  }
}
