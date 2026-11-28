/**
 * GrammarTable —— 语法范式表的 RTL 感知表格渲染器。
 *
 * 不复用 design-system/table：这里需要逐 cell 的 `dir` 切换
 * （可选 `rtl: boolean[]` 列覆盖，或 `isUgDominant()` 启发式）。
 */
import { EnrichedText } from "@/grammar/enriched-text";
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
