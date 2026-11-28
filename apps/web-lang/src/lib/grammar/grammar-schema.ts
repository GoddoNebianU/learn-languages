/**
 * 语法内容的 Zod schema。
 *
 * `src/data/grammar/uyghur/` 下全部 23 个内容文件 + manifest 都必须通过这些
 * schema 的 parse（模块加载时校验，见 `grammar-data.ts`）。
 */
import { z } from "zod";

const localizedTitleSchema = z.object({
  zh: z.string(),
  ug: z.string(),
});

const blockSchema = z.discriminatedUnion("type", [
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

const sectionSchema = z.object({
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

const manifestEntrySchema = z.object({
  id: z.string(),
  zh: z.string(),
  ug: z.string(),
  desc: z.string(),
});

export const manifestSchema = z.object({
  outlines: z.array(manifestEntrySchema),
  tables: z.array(manifestEntrySchema),
});

export type GrammarBlock = z.infer<typeof blockSchema>;
export type GrammarPage = z.infer<typeof grammarPageSchema>;
export type GrammarManifest = z.infer<typeof manifestSchema>;
export type GrammarManifestEntry = z.infer<typeof manifestEntrySchema>;

/** table block 收窄类型——渲染器用的便捷类型。 */
export interface TableBlock {
  type: "table";
  caption?: string;
  headers: string[];
  rows: string[][];
  rtl?: boolean[];
}
