import type { InflectionNoteData } from "@lernu/infra-tooling/ai-dto";

/**
 * 词典 UI 类型。跨服务的 wire shape（词形变化注释等）单一真源在
 * `@lernu/infra-tooling/ai-dto`，此处 re-export 以保持既有导入路径不变。
 */
export type { InflectionChainItem, InflectionNoteData } from "@lernu/infra-tooling/ai-dto";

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
