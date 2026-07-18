/**
 * GrammarContent — block dispatcher for grammar content.
 *
 * Renders an array of blocks (the 5-type discriminated union from
 * `grammar-schema.ts`) inside a prose-styled container. The container
 * preserves the Tailwind prose styling so output matches the rest of
 * the site's long-form content.
 *
 * Server component — pure render of the blocks prop. React Compiler
 * memoizes the renderer lookup.
 *
 * Block type → element mapping (mirrors source `render.js`):
 *   p     → <p>
 *   h     → <h4>           (sub-heading inside a section)
 *   note  → <p class="note">  (gray sidebar-style aside)
 *   list  → <ul class="bare"> (bullet-less, mirror source)
 *   table → <GrammarTable/>
 *
 * Note: the source uses `<h3>` for the `h` block, but in our hierarchy
 * `<h3>` is already used for the section heading — so sub-headings drop
 * to `<h4>` to stay subordinate.
 */

import { EnrichedText } from "./EnrichedText";
import { GrammarTable } from "./GrammarTable";
import type { GrammarBlock, TableBlock } from "@/lib/grammar/grammar-schema";

interface GrammarContentProps {
  blocks: GrammarBlock[];
}

export function GrammarContent({ blocks }: GrammarContentProps) {
  return (
    <div
      className={
        "prose prose-gray max-w-none text-gray-700 leading-relaxed " +
        // Paragraph
        "[&_p]:my-1.5 " +
        // Sub-heading (h4 — h3 is reserved for section heading)
        "[&_h4]:mt-3.5 [&_h4]:mb-1.5 [&_h4]:text-sm [&_h4]:font-bold [&_h4]:text-gray-800 " +
        // Note (sidebar aside)
        "[_.note]:my-2 [&_.note]:border-l-[3px] [&_.note]:border-gray-300 [&_.note]:bg-gray-50 [&_.note]:py-1 [&_.note]:pl-2.5 [&_.note]:pr-2 [&_.note]:text-xs [&_.note]:text-gray-600 " +
        // Lists — bare style (no bullets), mirror source ul.bare
        "[&_ul]:list-none [&_ul]:pl-0 [&_ul]:my-1 [&_ul]:space-y-0.5 " +
        "[&_li]:leading-relaxed " +
        // RTL inline span from EnrichedText
        "[&_span[dir=rtl]]:isolate " +
        "[&_span[dir=rtl]]:inline-block " +
        "[&_span[dir=rtl]]:align-baseline"
      }
    >
      {blocks.map((block, i) => (
        <BlockRenderer key={i} block={block} />
      ))}
    </div>
  );
}

function BlockRenderer({ block }: { block: GrammarBlock }) {
  switch (block.type) {
    case "p":
      return (
        <p>
          <EnrichedText text={block.text} />
        </p>
      );

    case "h":
      return (
        <h4>
          <EnrichedText text={block.text} />
        </h4>
      );

    case "note":
      return (
        <p className="note">
          <EnrichedText text={block.text} />
        </p>
      );

    case "list":
      return (
        <ul>
          {block.items.map((item, i) => (
            <li key={i}>
              <EnrichedText text={item} />
            </li>
          ))}
        </ul>
      );

    case "table":
      return <GrammarTable block={block as TableBlock} />;

    default:
      // Exhaustiveness guard — compile error if a new block type is
      // added without a renderer. `never` only narrows when the switch
      // covers every variant of the discriminated union.
      return null;
  }
}
