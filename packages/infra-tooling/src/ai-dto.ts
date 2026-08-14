import { z } from "zod";

/**
 * learn-languages ↔ learn-ai 之间跨 HTTP 传输的 AI wire shape 单一真源
 * （`@lernu/infra-tooling/ai-dto`）。两侧消费端只保留指向本包的 re-export stub。
 *
 * learn-ai 编排器内部专用的 schema（`PreprocessResult` / `EntriesGenerationResult` /
 * `DictionaryContext`）不在此处——它们从不过线，留在 learn-ai 本地的
 * `src/lib/ai/dictionary/types.ts`。
 */

// ─── 翻译（translate） ───────────────────────────────────────────

export type TSharedTranslationResult = {
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceIpa: string;
  targetIpa: string;
};

/** 校验翻译结果（含 AiCache 缓存读取）的 schema。与类型放在一起，避免静默漂移。 */
export const sharedTranslationResultSchema: z.ZodType<TSharedTranslationResult> =
  z.object({
    sourceText: z.string(),
    translatedText: z.string(),
    sourceLanguage: z.string(),
    targetLanguage: z.string(),
    sourceIpa: z.string(),
    targetIpa: z.string(),
  });

// ─── TTS（tts） ──────────────────────────────────────────────────

/**
 * TTS 合成的输出：base64 编码的音频字节 + MIME content type。独立成类型文件
 * （"use server" 文件无法导出类型）。
 */
export type TtsOutput = {
  audio: string;
  contentType: string;
};

/** 校验 TTS 结果（含 AiCache 缓存读取）的 schema。 */
export const ttsOutputSchema: z.ZodType<TtsOutput> = z.object({
  audio: z.string(),
  contentType: z.string(),
});

// ─── 词典（dictionary）——词形变化依赖 ────────────────────────────

/**
 * 词形变化链中的单个步骤。
 *
 * - `term`：该步骤的词形（原形、中间形态或用户输入）
 * - `note`：可选地描述相对上一步发生了什么变化（如 "加 -ful，形容词"）
 */
export type InflectionChainItem = {
  term: string;
  note?: string;
};

/**
 * 结构化的词形变化注释——由 LLM 直接产出，因此展示层永远不必解析扁平字符串。每个
 * `chain` 条目映射到各自独立的 HTML 元素，从而避免阿拉伯字母语言（维吾尔语、
 * 阿拉伯语等）中「词-箭头-词」序列被 RTL 重排。
 *
 * 输入 "shamefully" 的示例：
 *   {
 *     leadIn: "由原形 shame 经派生",
 *     chain: [
 *       { term: "shame" },
 *       { term: "shameful", note: "加 -ful，形容词" },
 *       { term: "shamefully", note: "加 -ly，副词" },
 *     ],
 *   }
 */
export type InflectionNoteData = {
  leadIn: string;
  chain: InflectionChainItem[];
};

export const inflectionChainItemSchema: z.ZodType<InflectionChainItem> =
  z.object({
    term: z.string(),
    note: z.string().optional(),
  });

export const inflectionNoteSchema: z.ZodType<InflectionNoteData> = z.object({
  leadIn: z.string(),
  chain: z.array(inflectionChainItemSchema).min(1),
});

export type ServiceOutputLookUp = {
  standardForm: string;
  entries: Array<{
    ipa?: string;
    definition: string;
    partOfSpeech?: string;
    example: string;
    exampleTranslation?: string;
  }>;
  inflectionNote?: InflectionNoteData;
};

/** 校验词典查询结果（含 AiCache 缓存读取）的 schema。 */
export const serviceOutputLookUpSchema: z.ZodType<ServiceOutputLookUp> =
  z.object({
    standardForm: z.string(),
    entries: z.array(
      z.object({
        ipa: z.string().optional(),
        definition: z.string(),
        partOfSpeech: z.string().optional(),
        example: z.string(),
        exampleTranslation: z.string().optional(),
      }),
    ),
    inflectionNote: inflectionNoteSchema
      .nullable()
      .optional()
      .transform((v) => v ?? undefined),
  });

// ─── 讲解（explain） ─────────────────────────────────────────────

/**
 * 文本讲解 AI 操作的输出——一个 Markdown 字符串，含四个部分
 * （## 翻译 / ## 句型句式 / ## 逐词分析 / ## 补充讲解）。
 *
 * 用 Markdown（而非结构化 JSON），以便结果能增量流式到客户端并渐进渲染。已登记在
 * OPERATION_SCHEMAS，使缓存读取经过校验。
 */
export type ServiceOutputExplain = string;

export const serviceOutputExplainSchema: z.ZodType<ServiceOutputExplain> = z
  .string()
  .min(1);
