/**
 * Course lesson wire schemas + reader types.
 *
 * Mirrors `apps/server/src/modules/languages/domains/course/course-content-schemas.ts`.
 * The lesson API returns untrusted JSON, so the page validates the item envelope
 * and its `content` payload before the reader renders anything.
 */
import { z } from "zod";

import type { TtsVoice } from "@/lib/preferences";

/* -------------------------------------------------------------------------- */
/* Content schemas                                                           */
/* -------------------------------------------------------------------------- */

export const vocabularyItemSchema = z.object({
  word: z.string(),
  pronunciation: z.string().optional(),
  translation: z.string(),
  partOfSpeech: z.string().optional(),
  example: z.string().optional(),
  exampleTranslation: z.string().optional(),
});

export const dialogueLineSchema = z.object({
  speaker: z.string(),
  /** One element per sentence — the word explorer sends only the clicked one. */
  sentences: z.array(z.string().min(1)).min(1),
  translation: z.string().optional(),
  gender: z.enum(["male", "female"]),
});

export const exerciseQuestionSchema = z.object({
  type: z.enum(["MULTIPLE_CHOICE", "FILL_BLANK"]),
  question: z.string(),
  options: z.array(z.string()).optional(),
  answer: z.union([z.number(), z.string()]),
  explanation: z.string().optional(),
});

export const lessonContentSchema = z.object({
  article: z
    .object({
      /** Paragraph → sentence 2-D array (word explorer uses the sentence). */
      paragraphs: z.array(z.array(z.string().min(1)).min(1)).min(1),
      translation: z.string().optional(),
      gender: z.enum(["male", "female"]),
    })
    .optional(),
  dialogue: z
    .object({
      lines: z.array(dialogueLineSchema),
    })
    .optional(),
  vocabulary: z
    .object({
      items: z.array(vocabularyItemSchema),
    })
    .optional(),
  grammar: z
    .object({
      body: z.string(),
    })
    .optional(),
  exercises: z
    .object({
      questions: z.array(exerciseQuestionSchema),
    })
    .optional(),
  illustration: z
    .object({
      dialogue: z.object({ path: z.string(), alt: z.string() }).optional(),
      article: z.object({ path: z.string(), alt: z.string() }).optional(),
    })
    .optional(),
});

/* -------------------------------------------------------------------------- */
/* Item envelope                                                             */
/* -------------------------------------------------------------------------- */

export const lessonItemSchema = z.object({
  id: z.string(),
  chapterId: z.string(),
  courseId: z.string(),
  type: z.string(),
  title: z.string(),
  sortOrder: z.number(),
  content: z.unknown().nullable().optional(),
});

export const lessonItemResponseSchema = z.object({ item: lessonItemSchema });

export type VocabularyItem = z.infer<typeof vocabularyItemSchema>;
export type DialogueLine = z.infer<typeof dialogueLineSchema>;
export type ExerciseQuestion = z.infer<typeof exerciseQuestionSchema>;
export type LessonContent = z.infer<typeof lessonContentSchema>;

/** Parsed lesson item: metadata validated, `content` narrowed to LessonContent. */
export type LessonItem = Omit<z.infer<typeof lessonItemSchema>, "content"> & {
  content: LessonContent;
};

/* -------------------------------------------------------------------------- */
/* Reader UI types                                                           */
/* -------------------------------------------------------------------------- */

export type TabId = "dialogue" | "article" | "vocabulary" | "grammar" | "exercises" | "review";

type LessonLabelKey = "dialogue" | "article" | "vocabulary" | "grammar" | "exercises" | "review";

export interface SectionMeta {
  id: TabId;
  labelKey: LessonLabelKey;
}

export type TextDir = "rtl" | "ltr";

export type WordClickHandler = (word: string, context?: string) => void;

export interface TtsControls {
  speak: (text: string, voice?: TtsVoice, forceRefresh?: boolean) => Promise<void>;
  playOrReplay: (text: string, voice?: TtsVoice) => Promise<void>;
  isLoading: boolean;
  isLoggedIn: boolean;
  onTtsError: (error: unknown) => void;
  isPlaying: boolean;
  hasAudio: boolean;
  currentTime: number;
  duration: number;
  speed: number;
  seek: (time: number) => void;
  togglePlayPause: () => void;
  setSpeed: (speed: number) => void;
}

/** Lesson reader speed presets (includes slow 0.5× / 0.75×). */
export const LESSON_SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5] as const;

export const SECTION_ORDER: SectionMeta[] = [
  { id: "dialogue", labelKey: "dialogue" },
  { id: "article", labelKey: "article" },
  { id: "vocabulary", labelKey: "vocabulary" },
  { id: "grammar", labelKey: "grammar" },
  { id: "exercises", labelKey: "exercises" },
  { id: "review", labelKey: "review" },
];

/** Languages rendered right-to-left by the reader. */
export const RTL_LANGUAGES = [
  "uyghur",
  "arabic",
  "hebrew",
  "persian",
  "urdu",
  "pashto",
  "kurdish",
  "sindhi",
];
