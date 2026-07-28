/**
 * EnrichedText — renders a mixed Chinese / Old Uyghur string.
 *
 * Old Uyghur runs (Arabic-script) detected by `segmentByScript` are
 * wrapped in `<span dir="rtl" className="font-ug">` to apply proper
 * Arabic-script font + RTL isolation — the React port of the source
 * `enrich()` helper that returned HTML strings.
 *
 * Server component — pure function of input text, deterministic, no
 * hydration concerns. React Compiler memoizes the segment map.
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
 * Render newlines as `<br>` for the non-UG segments. UG segments are
 * treated as a single run (newlines inside Arabic-script text are
 * vanishingly rare in this data set).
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
