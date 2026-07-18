/**
 * Old Uyghur (Arabic-script) text segmentation utilities.
 *
 * Verbatim port of the regex + heuristic from
 * `uyghur-grammar-chart/assets/js/render.js` — the RTL detection contract
 * for inline Uyghur text mixed with Chinese / Latin text.
 *
 * Why split into `segmentByScript` instead of returning HTML strings:
 * AGENTS.md forbids `dangerouslySetInnerHTML`. The original `enrich()`
 * returns HTML strings; this module returns structured segments that the
 * React `EnrichedText` component renders. Pure (deterministic, testable).
 */

/**
 * Arabic-script Unicode block ranges, used to detect inline Old Uyghur
 * text in mixed strings. DO NOT MODIFY — verbatim from source.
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
 * Returns true when Old Uyghur (Arabic-script) characters make up at
 * least half of the string (and there is at least one such character).
 *
 * Used by the table renderer to decide whether a cell should be
 * right-aligned (RTL-dominant) or left-aligned (LTR-dominant).
 *
 * Verbatim heuristic from source `render.js` — preserve the threshold.
 */
export function isUgDominant(text: string): boolean {
  if (!text) return false;
  const matches = text.match(UG_RE);
  const ugLength = matches ? matches.join("").length : 0;
  return ugLength > 0 && ugLength >= text.length / 2;
}

/**
 * Returns true when the string contains at least one Old Uyghur character.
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
 * Split a mixed-script string into contiguous runs of Uyghur / non-Uyghur
 * text. Each run is tagged with `isUg` so the renderer can wrap Uyghur
 * segments in a `<span dir="rtl" className="font-ug">`.
 *
 * Deterministic — given the same input always returns the same segments.
 * Resets the stateful `UG_RE` regex before iterating.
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
