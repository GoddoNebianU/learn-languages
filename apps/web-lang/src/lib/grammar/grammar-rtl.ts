/**
 * 老维文（阿拉伯字母）文本切分工具。
 *
 * 纯函数，返回结构化 segment，由 React `EnrichedText` 渲染
 * （禁止 dangerouslySetInnerHTML）。
 */

/**
 * 阿拉伯字母 Unicode 区段范围。
 */
const UG_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\u200C\u200D]+/g;

/** 老维文字符占字符串至少一半时返回 true（表格单元格对齐启发式）。 */
export function isUgDominant(text: string): boolean {
  if (!text) return false;
  const matches = text.match(UG_RE);
  const ugLength = matches ? matches.join("").length : 0;
  return ugLength > 0 && ugLength >= text.length / 2;
}

export interface TextSegment {
  text: string;
  isUg: boolean;
}

/** 把混排字符串切分为连续的维文 / 非维文片段。 */
export function segmentByScript(text: string): TextSegment[] {
  if (!text) return [];

  const segments: TextSegment[] = [];
  let lastIndex = 0;
  UG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = UG_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: text.slice(lastIndex, match.index),
        isUg: false,
      });
    }
    segments.push({ text: match[0], isUg: true });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), isUg: false });
  }

  return segments;
}
