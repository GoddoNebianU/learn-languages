"use client";

import type { InflectionNoteData } from "@/shared/types/dictionary-type";

/**
 * 渲染结构化的变形注释，每个词项和箭头各放在独立的隔离 HTML 元素
 * （<bdi dir="auto">）中。这能阻止浏览器的双向算法对 RTL 文字
 * （阿拉伯文/维文）的「词-箭头-词」链做重排。
 *
 * 数据从 LLM 到达时已结构化（见 stage1-preprocess prompt）—— 此处无需
 * 字符串解析。链上的每个词项和每个箭头天然成为独立元素。
 */
interface InflectionNoteProps {
  note: InflectionNoteData;
}

const ARROW = "→";

export function InflectionNote({ note }: InflectionNoteProps) {
  return (
    <>
      <span dir="auto">{note.leadIn}</span>
      {note.chain.map((item, i) => (
        <span key={i}>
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
