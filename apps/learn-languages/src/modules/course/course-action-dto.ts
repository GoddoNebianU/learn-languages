import { generateValidator } from "@/utils/validate";
import z from "zod";
import type { ActionResult } from "@/lib/action-result";
import { visibilitySchema, positiveId, paginationSchema } from "@/lib/validation";
import type { ChapterItemType, LessonContent } from "./course-repository-dto";
import { lessonContentSchema } from "./course-content-schemas";

// ============================================
// Course — input schemas
// ============================================

export const schemaActionInputCreateCourse = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  language: z.string().max(50).optional(),
  learnerLanguage: z.string().max(50).optional(),
  visibility: visibilitySchema.optional(),
  coverImage: z.string().url().max(1000).optional(),
});
export type ActionInputCreateCourse = z.infer<typeof schemaActionInputCreateCourse>;
export const validateActionInputCreateCourse = generateValidator(schemaActionInputCreateCourse);

export const schemaActionInputUpdateCourse = z.object({
  courseId: positiveId,
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  language: z.string().max(50).optional(),
  learnerLanguage: z.string().max(50).optional(),
  visibility: visibilitySchema.optional(),
  coverImage: z.string().url().max(1000).nullable().optional(),
});
export type ActionInputUpdateCourse = z.infer<typeof schemaActionInputUpdateCourse>;
export const validateActionInputUpdateCourse = generateValidator(schemaActionInputUpdateCourse);

export const schemaActionInputDeleteCourse = z.object({
  courseId: positiveId,
});
export type ActionInputDeleteCourse = z.infer<typeof schemaActionInputDeleteCourse>;
export const validateActionInputDeleteCourse = generateValidator(schemaActionInputDeleteCourse);

export const schemaActionInputGetCourseById = z.object({
  courseId: positiveId,
});
export type ActionInputGetCourseById = z.infer<typeof schemaActionInputGetCourseById>;
export const validateActionInputGetCourseById = generateValidator(schemaActionInputGetCourseById);

export const schemaActionInputGetPublicCourses = paginationSchema;
export type ActionInputGetPublicCourses = z.infer<typeof schemaActionInputGetPublicCourses>;
export const validateActionInputGetPublicCourses = generateValidator(
  schemaActionInputGetPublicCourses
);

export const schemaActionInputSearchPublicCourses = z.object({
  query: z.string().min(1).max(500),
  ...paginationSchema.shape,
});
export type ActionInputSearchPublicCourses = z.infer<typeof schemaActionInputSearchPublicCourses>;
export const validateActionInputSearchPublicCourses = generateValidator(
  schemaActionInputSearchPublicCourses
);

// ============================================
// Community — input schemas
// ============================================

export const schemaActionInputAddComment = z.object({
  courseId: positiveId,
  content: z.string().min(1).max(2000),
  chapterItemId: positiveId.optional(),
});
export type ActionInputAddComment = z.infer<typeof schemaActionInputAddComment>;
export const validateActionInputAddComment = generateValidator(schemaActionInputAddComment);

export const schemaActionInputSubmitRating = z.object({
  courseId: positiveId,
  rating: z.number().int().min(1).max(5),
  review: z.string().max(1000).optional(),
});
export type ActionInputSubmitRating = z.infer<typeof schemaActionInputSubmitRating>;
export const validateActionInputSubmitRating = generateValidator(schemaActionInputSubmitRating);

// ============================================
// Chapter — input schemas
// ============================================

export const schemaActionInputCreateChapter = z.object({
  courseId: positiveId,
  title: z.string().min(1).max(200),
});
export type ActionInputCreateChapter = z.infer<typeof schemaActionInputCreateChapter>;
export const validateActionInputCreateChapter = generateValidator(schemaActionInputCreateChapter);

export const schemaActionInputUpdateChapter = z.object({
  chapterId: positiveId,
  title: z.string().min(1).max(200).optional(),
  sortOrder: z.number().int().nonnegative().optional(),
});
export type ActionInputUpdateChapter = z.infer<typeof schemaActionInputUpdateChapter>;
export const validateActionInputUpdateChapter = generateValidator(schemaActionInputUpdateChapter);

export const schemaActionInputDeleteChapter = z.object({
  chapterId: positiveId,
});
export type ActionInputDeleteChapter = z.infer<typeof schemaActionInputDeleteChapter>;
export const validateActionInputDeleteChapter = generateValidator(schemaActionInputDeleteChapter);

export const schemaActionInputGetChaptersByCourseId = z.object({
  courseId: positiveId,
});
export type ActionInputGetChaptersByCourseId = z.infer<
  typeof schemaActionInputGetChaptersByCourseId
>;
export const validateActionInputGetChaptersByCourseId = generateValidator(
  schemaActionInputGetChaptersByCourseId
);

// ============================================
// ChapterItem — input schemas
// ============================================

const chapterItemTypeSchema = z.enum(["ARTICLE", "DIALOGUE", "MEMORIZE", "EXERCISE", "LESSON"]);

export const schemaActionInputCreateChapterItem = z.object({
  chapterId: positiveId,
  type: chapterItemTypeSchema,
  title: z.string().min(1).max(200),
  content: lessonContentSchema,
  deckId: positiveId.nullable().optional(),
});
export type ActionInputCreateChapterItem = z.infer<typeof schemaActionInputCreateChapterItem>;
export const validateActionInputCreateChapterItem = generateValidator(
  schemaActionInputCreateChapterItem
);

export const schemaActionInputUpdateChapterItem = z.object({
  chapterItemId: positiveId,
  title: z.string().min(1).max(200).optional(),
  content: lessonContentSchema.optional(),
  deckId: positiveId.nullable().optional(),
});
export type ActionInputUpdateChapterItem = z.infer<typeof schemaActionInputUpdateChapterItem>;
export const validateActionInputUpdateChapterItem = generateValidator(
  schemaActionInputUpdateChapterItem
);

export const schemaActionInputDeleteChapterItem = z.object({
  chapterItemId: positiveId,
});
export type ActionInputDeleteChapterItem = z.infer<typeof schemaActionInputDeleteChapterItem>;
export const validateActionInputDeleteChapterItem = generateValidator(
  schemaActionInputDeleteChapterItem
);

export const schemaActionInputGetChapterItems = z.object({
  chapterId: positiveId,
  summary: z.boolean().optional(),
});
export type ActionInputGetChapterItems = z.infer<typeof schemaActionInputGetChapterItems>;
export const validateActionInputGetChapterItems = generateValidator(schemaActionInputGetChapterItems);

// ============================================
// Enrollment — input schemas
// ============================================

export const schemaActionInputEnrollCourse = z.object({
  courseId: positiveId,
});
export type ActionInputEnrollCourse = z.infer<typeof schemaActionInputEnrollCourse>;
export const validateActionInputEnrollCourse = generateValidator(schemaActionInputEnrollCourse);

export const schemaActionInputUnenrollCourse = z.object({
  courseId: positiveId,
});
export type ActionInputUnenrollCourse = z.infer<typeof schemaActionInputUnenrollCourse>;
export const validateActionInputUnenrollCourse = generateValidator(
  schemaActionInputUnenrollCourse
);

// ============================================
// Output types
// ============================================

export type ActionOutputCourse = {
  id: number;
  title: string;
  description: string;
  language: string;
  userId: string;
  visibility: "PRIVATE" | "PUBLIC";
  isOfficial: boolean;
  coverImage: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ActionOutputPublicCourse = ActionOutputCourse & {
  userName: string | null;
  userUsername: string | null;
  chapterCount: number;
};

export type ActionOutputChapter = {
  id: number;
  courseId: number;
  title: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

export type ActionOutputChapterItem = {
  id: number;
  chapterId: number;
  type: ChapterItemType;
  title: string;
  sortOrder: number;
  content: LessonContent | null;
  deckId: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ActionOutputCreateCourse = {
  success: boolean;
  message: string;
  courseId?: number;
};

export type ActionOutputUpdateCourse = ActionResult;

export type ActionOutputDeleteCourse = ActionResult;

export type ActionOutputGetCourseById = ActionResult<ActionOutputCourse>;

export type ActionOutputGetMyCourses = ActionResult<ActionOutputCourse[]>;

export type ActionOutputGetPublicCourses = ActionResult<ActionOutputPublicCourse[]>;

export type ActionOutputSearchPublicCourses = ActionResult<ActionOutputPublicCourse[]>;

export type ActionOutputCreateChapter = {
  success: boolean;
  message: string;
  chapterId?: number;
};

export type ActionOutputUpdateChapter = ActionResult;

export type ActionOutputDeleteChapter = ActionResult;

export type ActionOutputGetChaptersByCourseId = ActionResult<ActionOutputChapter[]>;

export type ActionOutputCreateChapterItem = {
  success: boolean;
  message: string;
  chapterItemId?: number;
};

export type ActionOutputUpdateChapterItem = ActionResult;

export type ActionOutputDeleteChapterItem = ActionResult;

export type ActionOutputGetChapterItems = ActionResult<ActionOutputChapterItem[]>;

export type ActionOutputEnrollCourse = ActionResult;

export type ActionOutputUnenrollCourse = ActionResult;

export type ActionOutputGetEnrolledCourses = ActionResult<ActionOutputPublicCourse[]>;

export type ActionOutputCheckEnrollment = ActionResult<{ enrolled: boolean }>;
