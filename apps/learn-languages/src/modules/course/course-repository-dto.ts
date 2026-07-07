import { Visibility } from "../../../generated/prisma/enums";
import type {
  LessonContent,
  VocabularyItem,
  DialogueLine,
  ExerciseQuestion,
} from "./course-content-schemas";

// Re-export content types from the single source of truth (Zod schemas)
export type { LessonContent, VocabularyItem, DialogueLine, ExerciseQuestion };

// ============================================
// Content types
// ============================================

export type ChapterItemType = "ARTICLE" | "DIALOGUE" | "MEMORIZE" | "EXERCISE" | "LESSON";

// MEMORIZE items use the deckId field; content is empty.

// ============================================
// Course
// ============================================

export interface RepoInputCreateCourse {
  title: string;
  description?: string;
  language?: string;
  learnerLanguage?: string;
  userId: string;
  visibility?: Visibility;
  isOfficial?: boolean;
  coverImage?: string;
}

export interface RepoInputUpdateCourse {
  id: number;
  title?: string;
  description?: string;
  language?: string;
  learnerLanguage?: string;
  visibility?: Visibility;
  coverImage?: string | null;
}

export interface RepoInputDeleteCourse {
  id: number;
}

export interface RepoInputGetCourseById {
  id: number;
}

export interface RepoInputGetCoursesByUserId {
  userId: string;
}

export interface RepoInputGetPublicCourses {
  limit?: number;
  offset?: number;
}

export interface RepoInputSearchPublicCourses {
  query: string;
  limit?: number;
  offset?: number;
}

export type RepoOutputCourse = {
  id: number;
  title: string;
  description: string;
  language: string;
  learnerLanguage: string;
  userId: string;
  visibility: Visibility;
  isOfficial: boolean;
  coverImage: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RepoOutputPublicCourse = RepoOutputCourse & {
  userName: string | null;
  userUsername: string | null;
  chapterCount: number;
};

// ============================================
// Chapter
// ============================================

export interface RepoInputCreateChapter {
  courseId: number;
  title: string;
  sortOrder?: number;
}

export interface RepoInputUpdateChapter {
  id: number;
  title?: string;
  sortOrder?: number;
}

export interface RepoInputDeleteChapter {
  id: number;
}

export interface RepoInputGetChaptersByCourseId {
  courseId: number;
}

export type RepoOutputChapter = {
  id: number;
  courseId: number;
  title: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

// ============================================
// ChapterItem
// ============================================

export interface RepoInputCreateChapterItem {
  chapterId: number;
  type: ChapterItemType;
  title: string;
  sortOrder?: number;
  content: LessonContent;
  deckId?: number | null;
}

export interface RepoInputUpdateChapterItem {
  id: number;
  title?: string;
  sortOrder?: number;
  content?: LessonContent;
  deckId?: number | null;
}

export interface RepoInputDeleteChapterItem {
  id: number;
}

export interface RepoInputGetChapterItems {
  chapterId: number;
  summary?: boolean;
}

export type RepoOutputChapterItem = {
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

// ============================================
// Enrollment
// ============================================

export interface RepoInputCreateEnrollment {
  userId: string;
  courseId: number;
}

export interface RepoInputDeleteEnrollment {
  userId: string;
  courseId: number;
}

export interface RepoInputGetEnrollmentsByUserId {
  userId: string;
}

export interface RepoInputCheckEnrollment {
  userId: string;
  courseId: number;
}

export interface RepoInputGetEnrolledCourses {
  userId: string;
}

export type RepoOutputEnrollment = {
  id: number;
  userId: string;
  courseId: number;
  createdAt: Date;
};
