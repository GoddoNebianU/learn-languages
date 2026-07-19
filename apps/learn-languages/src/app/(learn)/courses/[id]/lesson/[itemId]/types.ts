import type { TtsVoice } from "@/shared/constants/preferences";

export type TabId = "dialogue" | "article" | "vocabulary" | "grammar" | "exercises";

export type LessonLabelKey = "dialogue" | "article" | "vocabulary" | "grammar" | "exercises";

export interface SectionMeta {
  id: TabId;
  labelKey: LessonLabelKey;
}

export type TextDir = "rtl" | "ltr";

export type WordClickHandler = (word: string) => void;

export interface TtsControls {
  speak: (text: string, voice?: TtsVoice, forceRefresh?: boolean) => Promise<void>;
  playOrReplay: (text: string, voice?: TtsVoice) => Promise<void>;
  isLoading: boolean;
  isLoggedIn: boolean;
  onTtsError: (error: unknown) => void;
}

export const SECTION_ORDER: SectionMeta[] = [
  { id: "dialogue", labelKey: "dialogue" },
  { id: "article", labelKey: "article" },
  { id: "vocabulary", labelKey: "vocabulary" },
  { id: "grammar", labelKey: "grammar" },
  { id: "exercises", labelKey: "exercises" },
];
