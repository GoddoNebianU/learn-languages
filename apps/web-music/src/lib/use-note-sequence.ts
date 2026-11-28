import { useState } from "react";

/**
 * 音序构建状态——竖笛/哨笛页共用的交互逻辑。
 * 加音 / 退格 / 清空 / 载入预设，全部作用在唱名字符串数组上。
 */
export function useNoteSequence() {
  const [seq, setSeq] = useState<string[]>([]);

  const addNote = (note: string) => {
    setSeq((prev) => [...prev, note]);
  };

  const removeLast = () => {
    setSeq((prev) => prev.slice(0, -1));
  };

  const clearAll = () => {
    setSeq([]);
  };

  const loadPreset = (notes: string[]) => {
    setSeq(notes);
  };

  return { seq, addNote, removeLast, clearAll, loadPreset };
}
