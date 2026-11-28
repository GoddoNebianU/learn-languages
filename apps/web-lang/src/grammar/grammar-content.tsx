/**
 * GrammarContent —— 语法内容的 block 分发器。
 *
 * Block 类型 → 元素映射（镜像源 render.js）：
 *   p → <p> / h → <h4> / note → <p class="note"> / list → <ul> / table → <GrammarTable/>
 */
import { EnrichedText } from "@/grammar/enriched-text";
import { GrammarTable } from "@/grammar/grammar-table";
import type { GrammarBlock } from "@/lib/grammar/grammar-schema";

interface GrammarContentProps {
  blocks: GrammarBlock[];
}

export function GrammarContent({ blocks }: GrammarContentProps) {
  return (
    <div
      className={
        "prose max-w-none leading-relaxed text-gray-700 prose-gray " +
        "[&_p]:my-1.5 " +
        "[&_h4]:mt-3.5 [&_h4]:mb-1.5 [&_h4]:text-sm [&_h4]:font-bold [&_h4]:text-gray-800 " +
        "[&_.note]:border-l-[3px] [&_.note]:border-gray-300 [&_.note]:bg-gray-50 [&_.note]:py-1 [&_.note]:pr-2 [&_.note]:pl-2.5 [&_.note]:text-xs [&_.note]:text-gray-600 [_.note]:my-2 " +
        "[&_ul]:my-1 [&_ul]:list-none [&_ul]:space-y-0.5 [&_ul]:pl-0 " +
        "[&_li]:leading-relaxed " +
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
      return <GrammarTable block={block} />;
  }
}
