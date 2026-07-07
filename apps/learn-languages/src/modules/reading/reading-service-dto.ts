import type { ReadingResult } from "@/shared/types/reading-type";

export type ServiceInputReadText = {
  text: string;
  targetLanguage: string;
  sourceLanguage?: string;
};

export type ServiceOutputReadText = ReadingResult;
