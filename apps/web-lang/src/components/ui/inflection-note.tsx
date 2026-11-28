/**
 * Structured inflection note rendering.
 *
 * Each term and arrow gets its own isolated `<bdi dir="auto">` so the bidi
 * algorithm cannot reorder the "word → arrow → word" chain for RTL scripts
 * (Uyghur/Arabic). Data arrives pre-structured from the LLM.
 */
import type { InflectionNoteData } from "@/lib/lang-types";

interface InflectionNoteProps {
  note: InflectionNoteData;
}

const ARROW = "→";

export function InflectionNote({ note }: InflectionNoteProps) {
  return (
    <>
      <span dir="auto">{note.leadIn}</span>
      {note.chain.map((item, index) => (
        <span key={index}>
          <bdi dir="auto" aria-hidden="true">
            {" "}
            {ARROW}{" "}
          </bdi>
          <bdi dir="auto">
            {item.term}
            {item.note && <span className="text-gray-400">（{item.note}）</span>}
          </bdi>
        </span>
      ))}
    </>
  );
}
