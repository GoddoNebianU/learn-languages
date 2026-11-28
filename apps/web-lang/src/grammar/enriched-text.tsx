/**
 * EnrichedText —— 渲染中维混排字符串。
 *
 * 由 `segmentByScript` 检测到的老维文片段被包进
 * `<span dir="rtl" className="font-ug">`，应用阿拉伯字母字体 + RTL 隔离。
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

/** 为非维文片段把换行渲染成 `<br>`。 */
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
