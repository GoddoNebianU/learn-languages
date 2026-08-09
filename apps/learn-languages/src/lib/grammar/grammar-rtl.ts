/**
 * 老维文（阿拉伯字母）文本切分工具。
 *
 * 逐字移植自 `uyghur-grammar-chart/assets/js/render.js` 中的正则 + 启发式——即
 * 中文 / 拉丁文混排中内联维文的 RTL 检测契约。
 *
 * 为什么拆成 `segmentByScript` 而不是返回 HTML 字符串：AGENTS.md 禁止
 * `dangerouslySetInnerHTML`。原版 `enrich()` 返回 HTML 字符串；本模块返回结构化的
 * segment，由 React `EnrichedText` 组件渲染。纯函数（确定性、可测试）。
 */

/**
 * 阿拉伯字母 Unicode 区段范围，用于检测混排字符串中的内联老维文。请勿修改——与
 * 源文件逐字一致。
 *
 *   \u0600-\u06FF  Arabic
 *   \u0750-\u077F  Arabic Supplement
 *   \uFB50-\uFDFF  Arabic Presentation Forms-A
 *   \uFE70-\uFEFF  Arabic Presentation Forms-B
 *   \u200C         ZERO WIDTH NON-JOINER
 *   \u200D         ZERO WIDTH JOINER
 */
export const UG_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\u200C\u200D]+/g;

/**
 * 当老维文（阿拉伯字母）字符占字符串至少一半（且至少存在一个此类字符）时返回 true。
 *
 * 表格渲染器用它判断单元格应右对齐（RTL 主导）还是左对齐（LTR 主导）。
 *
 * 启发式逻辑逐字取自源 `render.js`——请保留阈值。
 */
export function isUgDominant(text: string): boolean {
  if (!text) return false;
  const matches = text.match(UG_RE);
  const ugLength = matches ? matches.join("").length : 0;
  return ugLength > 0 && ugLength >= text.length / 2;
}

/**
 * 当字符串中至少含有一个老维文字符时返回 true。
 */
export function containsUg(text: string): boolean {
  if (!text) return false;
  UG_RE.lastIndex = 0;
  return UG_RE.test(text);
}

export interface TextSegment {
  text: string;
  isUg: boolean;
}

/**
 * 把混排字符串切分为连续的维文 / 非维文片段。每段都带 `isUg` 标记，渲染器据此把
 * 维文片段包进 `<span dir="rtl" className="font-ug">`。
 *
 * 确定性——相同输入总是返回相同 segment。迭代前会重置有状态的 `UG_RE` 正则。
 */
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
