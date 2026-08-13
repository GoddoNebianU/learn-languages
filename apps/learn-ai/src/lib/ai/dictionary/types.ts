import { z } from "zod";
import type {
  InflectionChainItem,
  InflectionNoteData,
} from "@/lib/types-dictionary";

export interface DictionaryContext {
  queryLang: string;
  definitionLang: string;
}

export interface PreprocessResult {
  isValid: boolean;
  inputType: "word" | "phrase";
  standardForm: string;
  confidence: "high" | "medium" | "low";
  reason: string;
  inflectionNote?: InflectionNoteData;
}

/**
 * 结构化词形变化注释的 Zod schema。
 *
 * 导出以便 `dictionary-service-dto.ts` 在缓存 schema 注册表中复用，无需重复定义形状。
 */
export const inflectionChainItemSchema: z.ZodType<InflectionChainItem> =
  z.object({
    term: z.string(),
    note: z.string().optional(),
  });

export const inflectionNoteSchema: z.ZodType<InflectionNoteData> = z.object({
  leadIn: z.string(),
  chain: z.array(inflectionChainItemSchema).min(1),
});

/**
 * 校验 LLM 预处理输出的 schema。
 *
 * `inputType` 和 `confidence` 用 `.transform()` 归一化 LLM 偶尔返回的中文
 * （"高"/"中"/"低"）或意外形态，保持输出类型与 `PreprocessResult` 一致，同时保留
 * `validatePreprocessResult` 此前提供的容错。
 */
export const preprocessResultSchema: z.ZodType<PreprocessResult> = z.object({
  isValid: z.boolean(),
  inputType: z.string().transform((v): "word" | "phrase" => {
    if (v === "word" || v === "phrase") return v;
    return "word";
  }),
  standardForm: z.string(),
  confidence: z.string().transform((v): "high" | "medium" | "low" => {
    const cv = v.toLowerCase();
    if (cv === "高" || cv === "high") return "high";
    if (cv === "中" || cv === "medium") return "medium";
    return "low";
  }),
  reason: z.string(),
  inflectionNote: inflectionNoteSchema
    .nullable()
    .optional()
    .transform((v) => v ?? undefined),
});

export interface EntriesGenerationResult {
  entries: Array<{
    ipa?: string;
    definition: string;
    partOfSpeech?: string;
    example: string;
    exampleTranslation?: string;
  }>;
}

export const entriesGenerationResultSchema: z.ZodType<EntriesGenerationResult> =
  z.object({
    entries: z.array(
      z.object({
        ipa: z.string().optional(),
        definition: z.string(),
        partOfSpeech: z.string().optional(),
        example: z.string(),
        exampleTranslation: z.string().optional(),
      }),
    ),
  });
