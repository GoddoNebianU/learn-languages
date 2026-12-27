import { chapterItemSchema } from "@/features/courses/types";
import { z } from "zod";
import type { TtsVoice } from "@/lib/preferences";
import { lessonContentSchema } from "@lernu/course/lesson";
export type { VocabularyItem, DialogueLine, ExerciseQuestion } from "@lernu/course/lesson";

const lessonItemSchema = chapterItemSchema.extend({ content: lessonContentSchema });
export const lessonItemResponseSchema = z.object({ item: lessonItemSchema });

export type LessonItem = z.infer<typeof lessonItemSchema>;

export type TabId = "dialogue" | "article" | "vocabulary" | "grammar" | "exercises" | "review";

export interface SectionMeta {
  id: TabId;
  labelKey: TabId;
}

export type TextDir = "rtl" | "ltr";

export type WordClickHandler = (word: string, context?: string) => void;

export interface TtsControls {
  speak: (text: string, voice?: TtsVoice) => Promise<void>;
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
