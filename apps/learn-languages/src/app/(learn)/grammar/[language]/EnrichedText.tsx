/**
 * EnrichedText —— 渲染中维混排字符串。
 *
 * 由 `segmentByScript` 检测到的老维文（阿拉伯字母）片段被包进
 * `<span dir="rtl" className="font-ug">`，以应用正确的阿拉伯字母字体
 * + RTL 隔离 —— 即源代码中返回 HTML 字符串的 `enrich()` 辅助函数的 React 版。
 *
 * 服务器组件 —— 输入文本的纯函数，确定性，无 hydrate 问题。
 * React Compiler 对分段结果做记忆化。
 */

import { Fragment, type ReactNode } from "react";
import { segmentByScript } from "@/lib/grammar/grammar-rtl";

interface EnrichedTextProps {
  text: string;
}

export function EnrichedText({ text }: EnrichedTextProps) {
  const segments = segmentByScript(text);

  if (segments.length === 0) return null;

  return (
    <>
      {segments.map((seg, i) =>
        seg.isUg ? (
          <span key={i} dir="rtl" className="isolate inline-block font-ug">
            {seg.text}
          </span>
        ) : (
          <Fragment key={i}>{renderWithLineBreaks(seg.text)}</Fragment>
        )
      )}
    </>
  );
}

/**
 * 为非维文片段把换行渲染成 `<br>`。维文片段按整段处理
 * （本数据集中阿拉伯字母文本里几乎不会出现换行）。
 */
function renderWithLineBreaks(text: string): ReactNode {
  if (!text.includes("\n")) return text;

  const parts = text.split("\n");
  return parts.map((part, i) => (
    <Fragment key={i}>
      {part}
      {i < parts.length - 1 && <br />}
    </Fragment>
  ));
}
