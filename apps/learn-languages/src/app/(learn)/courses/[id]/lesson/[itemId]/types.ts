import type { TtsVoice } from "@/shared/constants/preferences";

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

/** 课程页朗读速度档位（含慢速 0.5× / 0.75×），页头与文章播放条共用。 */
export const LESSON_SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5] as const;

export const SECTION_ORDER: SectionMeta[] = [
  { id: "dialogue", labelKey: "dialogue" },
  { id: "article", labelKey: "article" },
  { id: "vocabulary", labelKey: "vocabulary" },
  { id: "grammar", labelKey: "grammar" },
  { id: "exercises", labelKey: "exercises" },
  { id: "review", labelKey: "review" },
];
