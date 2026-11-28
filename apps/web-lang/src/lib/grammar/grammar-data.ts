/**
 * 维吾尔语语法数据加载器（Vite 版）。
 *
 * 静态 import + 模块加载时 `parse()`：
 * - 全部 23 个内容 JSON 文件 + manifest 以原始 JSON import。
 * - 模块加载时用 Zod schema 校验，任何数据漂移让 build 明确失败。
 * - 无运行时 fetch / loading / error 路径；~115 KB raw / ~15 KB gzip。
 */
import rawManifest from "@/data/grammar/uyghur/manifest.json";

// Outlines（8 篇）
import overview from "@/data/grammar/uyghur/outlines/overview.json";
import phonology from "@/data/grammar/uyghur/outlines/phonology.json";
import writing from "@/data/grammar/uyghur/outlines/writing.json";
import nominal from "@/data/grammar/uyghur/outlines/nominal.json";
import verbal from "@/data/grammar/uyghur/outlines/verbal.json";
import pronounsNumerals from "@/data/grammar/uyghur/outlines/pronouns-numerals.json";
import modifiers from "@/data/grammar/uyghur/outlines/modifiers.json";
import syntax from "@/data/grammar/uyghur/outlines/syntax.json";

// Tables（15 张）
import vowels from "@/data/grammar/uyghur/tables/vowels.json";
import consonants from "@/data/grammar/uyghur/tables/consonants.json";
import harmony from "@/data/grammar/uyghur/tables/harmony.json";
import cases from "@/data/grammar/uyghur/tables/cases.json";
import pluralPossessive from "@/data/grammar/uyghur/tables/plural-possessive.json";
import pronouns from "@/data/grammar/uyghur/tables/pronouns.json";
import numerals from "@/data/grammar/uyghur/tables/numerals.json";
import tensePresent from "@/data/grammar/uyghur/tables/tense-present.json";
import tensePast from "@/data/grammar/uyghur/tables/tense-past.json";
import tenseOther from "@/data/grammar/uyghur/tables/tense-other.json";
import mood from "@/data/grammar/uyghur/tables/mood.json";
import voices from "@/data/grammar/uyghur/tables/voices.json";
import nonfinite from "@/data/grammar/uyghur/tables/nonfinite.json";
import copula from "@/data/grammar/uyghur/tables/copula.json";
import functionWords from "@/data/grammar/uyghur/tables/function-words.json";

import {
  grammarPageSchema,
  manifestSchema,
  type GrammarManifest,
  type GrammarPage,
} from "./grammar-schema";

const manifest: GrammarManifest = manifestSchema.parse(rawManifest);

/**
 * 原始 JSON import——值标注为 `unknown`，避免 `resolveJsonModule` 推断出的
 * 宽类型泄漏到 schema parse 步骤。
 */
const rawPages: Record<string, unknown> = {
  overview,
  phonology,
  writing,
  nominal,
  verbal,
  "pronouns-numerals": pronounsNumerals,
  modifiers,
  syntax,
  vowels,
  consonants,
  harmony,
  cases,
  "plural-possessive": pluralPossessive,
  pronouns,
  numerals,
  "tense-present": tensePresent,
  "tense-past": tensePast,
  "tense-other": tenseOther,
  mood,
  voices,
  nonfinite,
  copula,
  "function-words": functionWords,
};

const pageMap: Record<string, GrammarPage> = {};
for (const [id, raw] of Object.entries(rawPages)) {
  pageMap[id] = grammarPageSchema.parse(raw);
}

/** Manifest 条目——章节顺序和目录的唯一真源。 */
export function getUyghurManifest(): GrammarManifest {
  return manifest;
}

/** 按 id 查找单个页面；未知 id 返回 `undefined`。 */
export function getUyghurPage(id: string): GrammarPage | undefined {
  return pageMap[id];
}
