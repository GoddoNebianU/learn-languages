"use client";

import type { InflectionNoteData } from "@/shared/types/dictionary-type";

/**
 * Renders a structured inflection note with each term and arrow in its own
 * isolated HTML element (<bdi dir="auto">). This prevents the browser's
 * bidirectional algorithm from reordering the word-arrow-word chain for RTL
 * scripts (Arabic/Uyghur).
 *
 * The data arrives pre-structured from the LLM (see stage1-preprocess prompt)
 * — no string parsing needed here. Each chain term and each arrow naturally
 * becomes a separate element.
 */
interface InflectionNoteProps {
  note: InflectionNoteData;
}

const ARROW = "→";

export function InflectionNote({ note }: InflectionNoteProps) {
  return (
    <>
      <span dir="auto">
        {note.leadIn}
      </span>
      {note.chain.map((item, i) => (
        <span key={i}>
          <bdi dir="auto" aria-hidden="true">
            {" "}
            {ARROW}{" "}
          </bdi>
          <bdi dir="auto">
            {item.term}
            {item.note && (
              <span className="text-gray-400">（{item.note}）</span>
            )}
          </bdi>
        </span>
      ))}
    </>
  );
}
