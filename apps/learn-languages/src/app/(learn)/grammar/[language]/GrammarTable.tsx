/**
 * GrammarTable — RTL-aware table renderer for grammar paradigm tables.
 *
 * Why not reuse `@goddonebianu/design-system/table`: that component is plain HTML
 * passthrough with hardcoded `text-left` and no per-cell/per-column
 * `dir` hook. Grammar tables need cell-level RTL switching based on
 * (a) the optional `rtl: boolean[]` column override from the schema,
 * or (b) the `isUgDominant()` heuristic from `grammar-rtl.ts`.
 *
 * Mirrors the visual density of the source `uyghur-grammar-chart`
 * stylesheet (1px borders, gray header, zebra rows) but expressed in
 * Tailwind v4 so it composes with the rest of the design system.
 *
 * Server component — pure render of the block prop.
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
          <caption className="caption-top pb-1.5 pt-0 text-left text-xs text-gray-600">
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
