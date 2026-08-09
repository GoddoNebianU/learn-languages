/**
 * 维吾尔语语法数据加载器。
 *
 * 静态 import + 模块加载时 `parse()`——镜像
 * `src/modules/course/course-data.ts` 的模式（项目约定）。
 *
 * 全部 23 个内容 JSON 文件加上 manifest 都以原始 JSON 形式 import（TS
 * `resolveJsonModule: true`），在模块加载时用 Zod schema 校验，并通过纯 getter
 * 暴露。
 *
 * 为什么用静态 import（而非运行时 `fetch`）：
 * - AGENTS.md 要求所有外部数据都过 Zod 校验；打包的可信 JSON 也算。
 * - 消除 8+ 次运行时往返、加载状态和错误路径。
 * - ~115 KB 原始 / ~15 KB gzip——对 bundle 来说微不足道。
 * - 校验在每个 Lambda 生命周期内只跑一次并缓存。
 */

import rawManifest from "@/data/grammar/uyghur/manifest.json";

// Outlines（8 篇）——章节级别的散文式概述。
import overview from "@/data/grammar/uyghur/outlines/overview.json";
import phonology from "@/data/grammar/uyghur/outlines/phonology.json";
import writing from "@/data/grammar/uyghur/outlines/writing.json";
import nominal from "@/data/grammar/uyghur/outlines/nominal.json";
import verbal from "@/data/grammar/uyghur/outlines/verbal.json";
import pronounsNumerals from "@/data/grammar/uyghur/outlines/pronouns-numerals.json";
import modifiers from "@/data/grammar/uyghur/outlines/modifiers.json";
import syntax from "@/data/grammar/uyghur/outlines/syntax.json";

// Tables（15 张）——范式 / 词形变化速查表。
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

// 模块加载时校验——任何文件漂移都会让 build 明确失败。
const manifest: GrammarManifest = manifestSchema.parse(rawManifest);

/**
 * 原始 JSON import——类型标注为 `unknown`，这样 `resolveJsonModule` 推断出的
 * 类型（会把 `kind` 这类字符串字面量字段放宽为 `string`）就不会泄漏到 schema
 * parse 步骤。下方的 Zod parse 会收窄到正确的可辨识联合。
 */
const rawPages: Record<string, unknown> = {
  // 概述
  overview,
  phonology,
  writing,
  nominal,
  verbal,
  "pronouns-numerals": pronounsNumerals,
  modifiers,
  syntax,
  // 表格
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

/**
 * page id → 已 parse 的页面数据映射。顺序与 manifest 一致，即语法参考的规范
 * 阅读顺序。
 */
const pageMap: Record<string, GrammarPage> = {};
for (const [id, raw] of Object.entries(rawPages)) {
  pageMap[id] = grammarPageSchema.parse(raw);
}

/**
 * Manifest 条目——所有章节条目（outlines + tables）的有序列表。manifest 是章节
 * 顺序和目录的唯一真源。
 */
export function getUyghurManifest(): GrammarManifest {
  return manifest;
}

/**
 * 按 id 查找单个页面。未知 id 返回 `undefined`。
 */
export function getUyghurPage(id: string): GrammarPage | undefined {
  return pageMap[id];
}

/**
 * 按规范阅读顺序返回所有页面（8 篇 outlines，然后 15 张 tables）。供单页语法视图
 * 渲染整本书以及章节间上一页/下一页导航使用。
 */
export function getUyghurAllPages(): GrammarPage[] {
  return [
    ...manifest.outlines.map((entry) => {
      const page = pageMap[entry.id];
      if (!page) throw new Error(`Grammar page missing: ${entry.id}`);
      return page;
    }),
    ...manifest.tables.map((entry) => {
      const page = pageMap[entry.id];
      if (!page) throw new Error(`Grammar page missing: ${entry.id}`);
      return page;
    }),
  ];
}
