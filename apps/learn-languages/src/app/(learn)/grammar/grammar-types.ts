/**
 * Grammar content block schema — pure structured data (no HTML).
 *
 * The JSON files in `public/grammar/` use this schema instead of raw HTML
 * strings. The renderer (`GrammarContent.tsx`) converts blocks to React
 * elements, replacing the old `dangerouslySetInnerHTML` approach.
 */

/** Formatting marks applied to inline text segments. */
export type TextMark = "strong" | "em" | "rtl" | "code";

/** A single inline text run with optional formatting marks. */
export interface TextNode {
  text: string;
  marks?: TextMark[];
}

/** Paragraph block — rendered as `<p>`. */
export interface ParagraphBlock {
  type: "paragraph";
  children: TextNode[];
}

/** Sub-heading block — rendered as `<h4>`. */
export interface HeadingBlock {
  type: "heading";
  children: TextNode[];
}

/** Unordered list block — rendered as `<ul>` with `<li>` items. */
export interface ListBlock {
  type: "list";
  items: TextNode[][];
}

/** Table block — rendered as `<table>` with optional header row. */
export interface TableBlock {
  type: "table";
  headers: TextNode[][];
  rows: TextNode[][][];
}

/** Union of all block types. */
export type Block = ParagraphBlock | HeadingBlock | ListBlock | TableBlock;

/** A grammar section containing structured blocks. */
export interface GrammarSection {
  id: string;
  title: string;
  blocks: Block[];
}

/** Top-level structure of a grammar JSON file. */
export interface GrammarFileData {
  title: string;
  sections: GrammarSection[];
}

/** Entry in the grammar index file. */
export interface GrammarFileIndex {
  id: string;
  title: string;
  file: string;
}
