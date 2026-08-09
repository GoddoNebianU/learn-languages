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

export type TSharedEntry = {
  definition: string;
  example: string;
  exampleTranslation?: string;
  partOfSpeech?: string;
  ipa?: string;
};

export type TSharedItem = {
  id?: number;
  standardForm: string;
  entries: TSharedEntry[];
  inflectionNote?: InflectionNoteData;
};
