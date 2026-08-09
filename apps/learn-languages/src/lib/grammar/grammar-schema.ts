/**
 * 语法内容的 Zod schema。
 *
 * 与 `uyghur-grammar-chart/assets/js/render.js` 顶部记录的 JSON schema 逐字镜像。
 * `src/data/grammar/uyghur/` 下全部 23 个内容文件加 manifest 都必须能通过这些
 * schema 的 parse——模块加载时校验见 `grammar-data.ts`。
 *
 * 设计说明：
 * - 对 `type` 用可辨识联合（Zod v4）——渲染器中获得穷尽 switch 收窄，且 parse
 *   比 v3 联合约快 50%。
 * - `rtl?: boolean[]` 保留以备前向兼容，尽管当前数据集从不使用它（0/114 张表）。
 *   零成本。
 * - `subtitle` 是普通字符串（未本地化）——与源一致。
 * - `title` 和 `heading` 是 `{ zh, ug }` 本地化——与源一致。
 */

import { z } from "zod";

const localizedTitleSchema = z.object({
  zh: z.string(),
  ug: z.string(),
});

export const blockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("p"),
    text: z.string(),
  }),
  z.object({
    type: z.literal("h"),
    text: z.string(),
  }),
  z.object({
    type: z.literal("note"),
    text: z.string(),
  }),
  z.object({
    type: z.literal("list"),
    items: z.array(z.string()),
  }),
  z.object({
    type: z.literal("table"),
    caption: z.string().optional(),
    headers: z.array(z.string()),
    rows: z.array(z.array(z.string())),
    rtl: z.array(z.boolean()).optional(),
  }),
]);

export const sectionSchema = z.object({
  heading: localizedTitleSchema,
  blocks: z.array(blockSchema),
});

export const grammarPageSchema = z.object({
  id: z.string(),
  kind: z.enum(["outline", "table"]),
  title: localizedTitleSchema,
  subtitle: z.string(),
  sections: z.array(sectionSchema),
});

export const manifestEntrySchema = z.object({
  id: z.string(),
  zh: z.string(),
  ug: z.string(),
  desc: z.string(),
});

export const manifestSchema = z.object({
  outlines: z.array(manifestEntrySchema),
  tables: z.array(manifestEntrySchema),
});

// 通过推断得到的类型——唯一真源。
export type GrammarBlock = z.infer<typeof blockSchema>;
export type GrammarSection = z.infer<typeof sectionSchema>;
export type GrammarPage = z.infer<typeof grammarPageSchema>;
export type GrammarManifest = z.infer<typeof manifestSchema>;
export type GrammarManifestEntry = z.infer<typeof manifestEntrySchema>;

/**
 * table block 收窄类型——渲染器用的便捷类型。
 * 与 `blockSchema` 的 table 变体保持同步。
 */
export interface TableBlock {
  type: "table";
  caption?: string;
  headers: string[];
  rows: string[][];
  rtl?: boolean[];
}
