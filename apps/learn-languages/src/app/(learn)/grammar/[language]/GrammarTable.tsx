/**
 * GrammarTable —— 语法范式表的 RTL 感知表格渲染器。
 *
 * 为何不复用 `@goddonebianu/design-system/table`：那个组件是纯 HTML 直通，
 * 写死 `text-left` 且没有逐 cell/逐列的 `dir` 钩子。语法表需要 cell 级 RTL 切换，
 * 依据 (a) 来自 schema 的可选 `rtl: boolean[]` 列覆盖，或
 * (b) 来自 `grammar-rtl.ts` 的 `isUgDominant()` 启发式。
 *
 * 视觉密度镜像源 `uyghur-grammar-chart` 样式表（1px 边框、灰色表头、斑马行），
 * 但用 Tailwind v4 表达，使其能与设计系统其余部分组合。
 *
 * 服务器组件 —— 对 block prop 的纯渲染。
 */

import { EnrichedText } from "./EnrichedText";
import { isUgDominant } from "@/lib/grammar/grammar-rtl";
import type { TableBlock } from "@/lib/grammar/grammar-schema";

interface GrammarTableProps {
  block: TableBlock;
}

export function GrammarTable({ block }: GrammarTableProps) {
  const { caption, headers, rows, rtl } = block;
  const hasHeaders = headers.length > 0;

  return (
    <div className="my-3 w-full overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        {caption && (
          <caption className="caption-top pt-0 pb-1.5 text-left text-xs text-gray-600">
            <EnrichedText text={caption} />
          </caption>
        )}
        {hasHeaders && (
          <thead>
            <tr>
              {headers.map((header, i) => (
                <th
                  key={i}
                  className="border border-gray-800 bg-gray-100 px-2 py-1.5 text-center font-bold"
                >
                  <EnrichedText text={header} />
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} className={ri % 2 === 1 ? "bg-gray-50" : undefined}>
              {row.map((cell, ci) => {
                const isRtl = rtl?.[ci] ?? isUgDominant(cell);
                return (
                  <td
                    key={ci}
                    dir={isRtl ? "rtl" : "ltr"}
                    className={
                      "border border-gray-800 px-2 py-1.5 align-top " +
                      (isRtl ? "text-right" : "text-left")
                    }
                  >
                    <EnrichedText text={cell} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
