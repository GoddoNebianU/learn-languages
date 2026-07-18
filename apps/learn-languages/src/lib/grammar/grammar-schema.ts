/**
 * Zod schemas for grammar content.
 *
 * Verbatim mirror of the JSON schema documented at the top of
 * `uyghur-grammar-chart/assets/js/render.js`. All 23 content files plus
 * the manifest from `src/data/grammar/uyghur/` must parse cleanly against
 * these schemas — see `grammar-data.ts` for the module-load validation.
 *
 * Design notes:
 * - Discriminated union on `type` (Zod v4) — gives exhaustive switch
 *   narrowing in the renderer and ~50% faster parse than v3 unions.
 * - `rtl?: boolean[]` is kept for forward compatibility even though the
 *   current data set never uses it (0/114 tables). Costs nothing.
 * - `subtitle` is a plain string (not localized) — matches the source.
 * - `title` and `heading` are `{ zh, ug }` localized — matches the source.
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

// Types via inference — single source of truth.
export type GrammarBlock = z.infer<typeof blockSchema>;
export type GrammarSection = z.infer<typeof sectionSchema>;
export type GrammarPage = z.infer<typeof grammarPageSchema>;
export type GrammarManifest = z.infer<typeof manifestSchema>;
export type GrammarManifestEntry = z.infer<typeof manifestEntrySchema>;

/**
 * Table block narrowed type — convenience for the renderer.
 * Kept in sync with the table variant of `blockSchema`.
 */
export interface TableBlock {
  type: "table";
  caption?: string;
  headers: string[];
  rows: string[][];
  rtl?: boolean[];
}
