/**
 * 竖笛指法表数据 —— sprite sheet 布局常量
 * 与全部 12 个调的唱名到音符的映射。
 *
 * Sprite sheet：public/recorder/zhifa.png (1278×968px)
 * 27 列 = 从低音 C 到高音 D 的音符。
 */

import { KEY_SOLFEGE } from "./recorderSolfege";

export { KEY_SOLFEGE };

/** 27 个音名（原 Python 中的 fn_indexes） */
export const FN_INDEXES: string[] = [
  "c",
  "sc",
  "d",
  "sd",
  "e",
  "f",
  "sf",
  "g",
  "sg",
  "a",
  "sa",
  "b",
  "c.",
  "sc.",
  "d.",
  "sd.",
  "e.",
  "f.",
  "sf.",
  "g.",
  "sg.",
  "a.",
  "sa.",
  "b.",
  "c..",
  "sc..",
  "d..",
];

/** 12 个调名（原 Python 中的 numbers_indexes） */
export const KEY_NAMES: string[] = [
  "C",
  "bD",
  "D",
  "bE",
  "E",
  "F",
  "bG",
  "G",
  "bA",
  "A",
  "bB",
  "B",
];

/** 每个调的唱名映射（12×27）——见 recorderSolfege.ts */

/** FN_INDEXES[0] 的 MIDI 音符号（C4 = 中央 C） */
export const NOTE_BASE_MIDI = 60;
/** 标准 A4 = 440 Hz */
const A4_FREQ = 440;

/** A4 的 MIDI 音符号 */
const A4_MIDI = 69;

/**
 * 将音符 index（0–26）转换为以 Hz 为单位的频率。
 * index 0 = C4（261.63 Hz），index 12 = C5，index 24 = C6。
 */
export function getFrequencyForNoteIndex(index: number): number {
  return A4_FREQ * Math.pow(2, (NOTE_BASE_MIDI + index - A4_MIDI) / 12);
}

/** Sprite sheet 尺寸 */
export const SPRITE_WIDTH = 1278;
export const SPRITE_HEIGHT = 968;

/** 列裁剪常量 */
export const COL_X_OFFSET = 122;
export const COL_WIDTH = 42;
export const DIAGRAM_Y = 56;
export const DIAGRAM_HEIGHT = 208;
export const NUMBER_Y_START = 282;
export const NUMBER_HEIGHT = 54;

/**
 * 在给定调的数组中查找唱名，返回对应的列 index。
 * 未找到则返回 null。
 */
export function getNoteIndexForKey(keyIndex: number, solfege: string): number | null {
  const row = KEY_SOLFEGE[keyIndex];
  if (!row) return null;
  const idx = row.indexOf(solfege);
  return idx >= 0 ? idx : null;
}

/**
 * 获取给定调的所有去重唱名。
 * 按八度分组返回：lower（前导点）、base、upper（末尾一个或多个点）。
 */
export function getSolfegeForKey(keyIndex: number): {
  lower: string[];
  base: string[];
  upper: string[];
} {
  const row = KEY_SOLFEGE[keyIndex];
  const lower: string[] = [];
  const base: string[] = [];
  const upper: string[] = [];
  for (const s of row) {
    if (!s) continue;
    if (s.startsWith(".")) {
      if (!lower.includes(s)) lower.push(s);
    } else if (s.endsWith("..")) {
      if (!upper.includes(s)) upper.push(s);
    } else if (s.endsWith(".")) {
      if (!upper.includes(s)) upper.push(s);
    } else {
      if (!base.includes(s)) base.push(s);
    }
  }
  return { lower, base, upper };
}
