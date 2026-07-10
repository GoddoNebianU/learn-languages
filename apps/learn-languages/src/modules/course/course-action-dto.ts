import { generateValidator } from "@/utils/validate";
import z from "zod";
import type { ActionResult } from "@/lib/action-result";
import { lessonContentSchema } from "./course-content-schemas";

export type ChapterItemType = "ARTICLE" | "DIALOGUE" | "MEMORIZE" | "EXERCISE" | "LESSON";

// ============================================
// Shared input schemas
// ============================================

const courseIdSchema = z.string().min(1).max(100);
const chapterIdSchema = z.string().min(1).max(100);
const itemIdSchema = z.string().min(1).max(100);

// ============================================
// Community — input schemas
// ============================================

export const schemaActionInputAddComment = z.object({
  courseId: courseIdSchema,
  content: z.string().min(1).max(2000),
  chapterItemId: itemIdSchema.optional(),
});
export type ActionInputAddComment = z.infer<typeof schemaActionInputAddComment>;
export const validateActionInputAddComment = generateValidator(schemaActionInputAddComment);

export const schemaActionInputSubmitRating = z.object({
  courseId: courseIdSchema,
  rating: z.number().int().min(1).max(5),
  review: z.string().max(1000).optional(),
});
export type ActionInputSubmitRating = z.infer<typeof schemaActionInputSubmitRating>;
export const validateActionInputSubmitRating = generateValidator(schemaActionInputSubmitRating);

// ============================================
// Enrollment — input schemas
// ============================================

export const schemaActionInputEnrollCourse = z.object({
  courseId: courseIdSchema,
});
export type ActionInputEnrollCourse = z.infer<typeof schemaActionInputEnrollCourse>;
export const validateActionInputEnrollCourse = generateValidator(schemaActionInputEnrollCourse);

export const schemaActionInputUnenrollCourse = z.object({
  courseId: courseIdSchema,
});
export type ActionInputUnenrollCourse = z.infer<typeof schemaActionInputUnenrollCourse>;
export const validateActionInputUnenrollCourse = generateValidator(schemaActionInputUnenrollCourse);

// ============================================
// Output types
// ============================================

export type ActionOutputCourse = {
  id: string;
  title: string;
  description: string;
  language: string;
  learnerLanguage: string;
};

export type ActionOutputPublicCourse = ActionOutputCourse & {
  chapterCount: number;
};

export type ActionOutputChapter = {
  id: string;
  courseId: string;
  title: string;
  sortOrder: number;
};

export type ActionOutputChapterItem = {
  id: string;
  chapterId: string;
  courseId: string;
  type: ChapterItemType;
  title: string;
  sortOrder: number;
  content: LessonContent | null;
  deckId: number | null;
};

export type { LessonContent, VocabularyItem, DialogueLine, ExerciseQuestion } from "./course-content-schemas";

import type { LessonContent } from "./course-content-schemas";

// ============================================
// Action result types
// ============================================

export type ActionOutputGetCourseById = ActionResult<ActionOutputCourse>;
export type ActionOutputGetPublicCourses = ActionResult<ActionOutputPublicCourse[]>;
export type ActionOutputSearchPublicCourses = ActionResult<ActionOutputPublicCourse[]>;
export type ActionOutputGetChaptersByCourseId = ActionResult<ActionOutputChapter[]>;
export type ActionOutputGetChapterItems = ActionResult<ActionOutputChapterItem[]>;
export type ActionOutputEnrollCourse = ActionResult;
export type ActionOutputUnenrollCourse = ActionResult;
export type ActionOutputGetEnrolledCourses = ActionResult<ActionOutputPublicCourse[]>;
export type ActionOutputCheckEnrollment = ActionResult<{ enrolled: boolean }>;
