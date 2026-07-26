/**
 * Recorder fingering chart data — sprite sheet layout constants
 * and solfege-to-note mapping for all 12 keys.
 *
 * Sprite sheet: public/recorder/zhifa.png (1278×968px)
 * 27 columns = notes from low C to high D.
 */

import { KEY_SOLFEGE } from "./recorderSolfege";

export { KEY_SOLFEGE };

/** 27 note names (fn_indexes in original Python) */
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

/** 12 key names (numbers_indexes in original Python) */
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

/** Solfege mapping per key (12×27) — see recorderSolfege.ts */

/** MIDI note number for FN_INDEXES[0] (C4 = middle C) */
export const NOTE_BASE_MIDI = 60;
/** Standard A4 = 440 Hz */
const A4_FREQ = 440;

/** MIDI note number for A4 */
const A4_MIDI = 69;

/**
 * Convert a note index (0–26) to its frequency in Hz.
 * Index 0 = C4 (261.63 Hz), index 12 = C5, index 24 = C6.
 */
export function getFrequencyForNoteIndex(index: number): number {
  return A4_FREQ * Math.pow(2, (NOTE_BASE_MIDI + index - A4_MIDI) / 12);
}

/** Sprite sheet dimensions */
export const SPRITE_WIDTH = 1278;
export const SPRITE_HEIGHT = 968;

/** Column crop constants */
export const COL_X_OFFSET = 122;
export const COL_WIDTH = 42;
export const DIAGRAM_Y = 56;
export const DIAGRAM_HEIGHT = 208;
export const NAME_Y = 264;
export const NAME_HEIGHT = 18;
export const NUMBER_Y_START = 282;
export const NUMBER_HEIGHT = 54;

/**
 * Look up a solfege name in the given key's array and return the column index.
 * Returns null if not found.
 */
export function getNoteIndexForKey(keyIndex: number, solfege: string): number | null {
  const row = KEY_SOLFEGE[keyIndex];
  if (!row) return null;
  const idx = row.indexOf(solfege);
  return idx >= 0 ? idx : null;
}

/**
 * Get all unique solfege names for a given key.
 * Returns them grouped by octave: lower (leading dot), base, upper (trailing dot/dots).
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
