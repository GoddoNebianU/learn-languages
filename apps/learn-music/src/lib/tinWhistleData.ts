/**
 * D 调哨笛（tin whistle / penny whistle）指法表数据。
 *
 * 哨笛是六孔全音阶（diatonic）乐器：正面 6 个指孔（左手 3 + 右手 3），无背孔。
 * holes 数组从吹嘴端数起（index 0 = 最靠近吹嘴），true = 按住。
 *
 * 第一八度顶音 C♯6 与第二八度 C♯7 均为全开指法；
 * C♮6 用交叉指法（个别厂牌略有差异）。
 */

/** 标准 A4 = 440 Hz */
const A4_FREQ = 440;
/** A4 的 MIDI 音符号 */
const A4_MIDI = 69;

export interface TinWhistleNote {
  /** 音名（如 "D5"、"C♮6"） */
  name: string;
  /** MIDI 音符号 */
  midi: number;
  /** 相对 D 大调的唱名（♭7 = C 自然音） */
  solfege: string;
  /** 6 个指孔，index 0 最靠近吹嘴；true = 按住 */
  holes: boolean[];
  /** 第二八度（超吹获得） */
  overblown: boolean;
  /** 交叉指法（C 自然音） */
  crossFingering: boolean;
}

/** MIDI 音符号 → 频率（Hz） */
export function getFrequencyForMidi(midi: number): number {
  return A4_FREQ * Math.pow(2, (midi - A4_MIDI) / 12);
}

/** D 调哨笛标准指法：第一八度（8 音）+ 第二八度超吹（7 音） */
export const TIN_WHISTLE_NOTES: TinWhistleNote[] = [
  // === 第一八度 ===
  {
    name: "D5",
    midi: 62,
    solfege: "1",
    holes: [true, true, true, true, true, true],
    overblown: false,
    crossFingering: false,
  },
  {
    name: "E5",
    midi: 64,
    solfege: "2",
    holes: [true, true, true, true, true, false],
    overblown: false,
    crossFingering: false,
  },
  {
    name: "F#5",
    midi: 66,
    solfege: "3",
    holes: [true, true, true, true, false, false],
    overblown: false,
    crossFingering: false,
  },
  {
    name: "G5",
    midi: 67,
    solfege: "4",
    holes: [true, true, true, false, false, false],
    overblown: false,
    crossFingering: false,
  },
  {
    name: "A5",
    midi: 69,
    solfege: "5",
    holes: [true, true, false, false, false, false],
    overblown: false,
    crossFingering: false,
  },
  {
    name: "B5",
    midi: 71,
    solfege: "6",
    holes: [true, false, false, false, false, false],
    overblown: false,
    crossFingering: false,
  },
  {
    name: "C♮6",
    midi: 72,
    solfege: "♭7",
    holes: [true, false, true, true, false, false],
    overblown: false,
    crossFingering: true,
  },
  {
    name: "C#6",
    midi: 73,
    solfege: "7",
    holes: [false, false, false, false, false, false],
    overblown: false,
    crossFingering: false,
  },
  // === 第二八度（超吹） ===
  {
    name: "D6",
    midi: 74,
    solfege: "1.",
    holes: [true, true, true, true, true, true],
    overblown: true,
    crossFingering: false,
  },
  {
    name: "E6",
    midi: 76,
    solfege: "2.",
    holes: [true, true, true, true, true, false],
    overblown: true,
    crossFingering: false,
  },
  {
    name: "F#6",
    midi: 78,
    solfege: "3.",
    holes: [true, true, true, true, false, false],
    overblown: true,
    crossFingering: false,
  },
  {
    name: "G6",
    midi: 79,
    solfege: "4.",
    holes: [true, true, true, false, false, false],
    overblown: true,
    crossFingering: false,
  },
  {
    name: "A6",
    midi: 81,
    solfege: "5.",
    holes: [true, true, false, false, false, false],
    overblown: true,
    crossFingering: false,
  },
  {
    name: "B6",
    midi: 83,
    solfege: "6.",
    holes: [true, false, false, false, false, false],
    overblown: true,
    crossFingering: false,
  },
  {
    name: "C#7",
    midi: 85,
    solfege: "7.",
    holes: [false, false, false, false, false, false],
    overblown: true,
    crossFingering: false,
  },
];
