import type { TSharedTranslationResult } from "@/shared/types/translator-type";

export type ServiceInputTranslateText = {
  sourceText: string;
  targetLanguage: string;
  forceRetranslate: boolean;
  needIpa: boolean;
  userId?: string;
  sourceLanguage?: string;
};

export type ServiceOutputTranslateText = TSharedTranslationResult;

// 已弃用的 genIPA 函数的 DTO 类型
export type ServiceInputGenIPA = {
  text: string;
};

export type ServiceOutputGenIPA = string;

// 已弃用的 genLanguage 函数的 DTO 类型
export type ServiceInputGenLanguage = {
  text: string;
};

export type ServiceOutputGenLanguage = string;
