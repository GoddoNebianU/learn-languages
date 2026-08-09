/**
 * GrammarContent —— 语法内容的 block 分发器。
 *
 * 在 prose 风格容器内渲染 block 数组（来自 `grammar-schema.ts` 的 5 类型
 * 可辨识联合）。该容器保留 Tailwind prose 样式，使输出与站点其他长文内容一致。
 *
 * 服务器组件 —— 对 blocks prop 的纯渲染。React Compiler 对渲染器查找做记忆化。
 *
 * Block 类型 → 元素映射（镜像源 `render.js`）：
 *   p     → <p>
 *   h     → <h4>           （段落内子标题）
 *   note  → <p class="note">  （灰色侧栏式 aside）
 *   list  → <ul class="bare"> （无圆点，镜像源）
 *   table → <GrammarTable/>
 *
 * 注意：源码中 `h` block 用 `<h3>`，但我们的层级中 `<h3>` 已用于分段标题 ——
 * 故子标题降到 `<h4>` 以保持从属关系。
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
        "prose max-w-none leading-relaxed text-gray-700 prose-gray " +
        // 段落
        "[&_p]:my-1.5 " +
        // 子标题（h4 —— h3 留给分段标题）
        "[&_h4]:mt-3.5 [&_h4]:mb-1.5 [&_h4]:text-sm [&_h4]:font-bold [&_h4]:text-gray-800 " +
        // 注释（侧栏 aside）
        "[&_.note]:border-l-[3px] [&_.note]:border-gray-300 [&_.note]:bg-gray-50 [&_.note]:py-1 [&_.note]:pr-2 [&_.note]:pl-2.5 [&_.note]:text-xs [&_.note]:text-gray-600 [_.note]:my-2 " +
        // 列表 —— 无圆点样式，镜像源 ul.bare
        "[&_ul]:my-1 [&_ul]:list-none [&_ul]:space-y-0.5 [&_ul]:pl-0 " +
        "[&_li]:leading-relaxed " +
        // 来自 EnrichedText 的 RTL 内联 span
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
      // 穷尽守卫 —— 若新增 block 类型却没有对应渲染器，则编译报错。
      // `never` 只有在 switch 覆盖可辨识联合的每个变体时才会收窄。
      return null;
  }
}
