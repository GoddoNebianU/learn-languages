/**
 * D 调哨笛（tin whistle / penny whistle）指法表数据——假定高音（soprano）D 调，
 * 音域 D5 起；低音 D 哨笛整体低一个八度、指法相同。
 *
 * 哨笛是六孔全音阶（diatonic）乐器：正面 6 个指孔（左手 3 + 右手 3），无背孔。
 * holes 数组从吹嘴端数起（index 0 = 最靠近吹嘴），true = 按住。
 *
 * 第一/二八度为标准指法；C♮6 用交叉指法（个别厂牌略有差异）。
 * 第三八度需强气流超吹，实际可用性因厂牌/乐器而异——指法为社区共识
 * （Chiff & Fipple：D7 ○●●○○○、E7 ●●○●●○、F#7 ●○●●●●、G7 ●●●○○○；
 * A7 参考 Woodwind Fingering Guide 12–|––3）。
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
  /** 相对 D 大调的唱名（♭7 = C 自然音；末尾点数 = 八度，如 "1.." = 第三八度主音） */
  solfege: string;
  /** 6 个指孔，index 0 最靠近吹嘴；true = 按住 */
  holes: boolean[];
  /** 八度（第三八度 = 强超吹泛音） */
  octave: 1 | 2 | 3;
  /** 交叉指法（C 自然音） */
  crossFingering: boolean;
}

/** MIDI 音符号 → 频率（Hz） */
export function getFrequencyForMidi(midi: number): number {
  return A4_FREQ * Math.pow(2, (midi - A4_MIDI) / 12);
}

/** D 调哨笛指法：第一八度（8 音）+ 第二八度超吹（7 音）+ 第三八度强超吹（5 音） */
export const TIN_WHISTLE_NOTES: TinWhistleNote[] = [
  // === 第一八度 ===
  {
    name: "D5",
    midi: 62,
    solfege: "1",
    holes: [true, true, true, true, true, true],
    octave: 1,
    crossFingering: false,
  },
  {
    name: "E5",
    midi: 64,
    solfege: "2",
    holes: [true, true, true, true, true, false],
    octave: 1,
    crossFingering: false,
  },
  {
    name: "F#5",
    midi: 66,
    solfege: "3",
    holes: [true, true, true, true, false, false],
    octave: 1,
    crossFingering: false,
  },
  {
    name: "G5",
    midi: 67,
    solfege: "4",
    holes: [true, true, true, false, false, false],
    octave: 1,
    crossFingering: false,
  },
  {
    name: "A5",
    midi: 69,
    solfege: "5",
    holes: [true, true, false, false, false, false],
    octave: 1,
    crossFingering: false,
  },
  {
    name: "B5",
    midi: 71,
    solfege: "6",
    holes: [true, false, false, false, false, false],
    octave: 1,
    crossFingering: false,
  },
  {
    name: "C♮6",
    midi: 72,
    solfege: "♭7",
    holes: [true, false, true, true, false, false],
    octave: 1,
    crossFingering: true,
  },
  {
    name: "C#6",
    midi: 73,
    solfege: "7",
    holes: [false, false, false, false, false, false],
    octave: 1,
    crossFingering: false,
  },
  // === 第二八度（超吹） ===
  {
    name: "D6",
    midi: 74,
    solfege: "1.",
    holes: [true, true, true, true, true, true],
    octave: 2,
    crossFingering: false,
  },
  {
    name: "E6",
    midi: 76,
    solfege: "2.",
    holes: [true, true, true, true, true, false],
    octave: 2,
    crossFingering: false,
  },
  {
    name: "F#6",
    midi: 78,
    solfege: "3.",
    holes: [true, true, true, true, false, false],
    octave: 2,
    crossFingering: false,
  },
  {
    name: "G6",
    midi: 79,
    solfege: "4.",
    holes: [true, true, true, false, false, false],
    octave: 2,
    crossFingering: false,
  },
  {
    name: "A6",
    midi: 81,
    solfege: "5.",
    holes: [true, true, false, false, false, false],
    octave: 2,
    crossFingering: false,
  },
  {
    name: "B6",
    midi: 83,
    solfege: "6.",
    holes: [true, false, false, false, false, false],
    octave: 2,
    crossFingering: false,
  },
  {
    name: "C#7",
    midi: 85,
    solfege: "7.",
    holes: [false, false, false, false, false, false],
    octave: 2,
    crossFingering: false,
  },
  // === 第三八度（强超吹，厂牌差异大） ===
  {
    name: "D7",
    midi: 98,
    solfege: "1..",
    holes: [false, true, true, false, false, false],
    octave: 3,
    crossFingering: false,
  },
  {
    name: "E7",
    midi: 100,
    solfege: "2..",
    holes: [true, true, false, true, true, false],
    octave: 3,
    crossFingering: false,
  },
  {
    name: "F#7",
    midi: 102,
    solfege: "3..",
    holes: [true, false, true, true, true, true],
    octave: 3,
    crossFingering: false,
  },
  {
    name: "G7",
    midi: 103,
    solfege: "4..",
    holes: [true, true, true, false, false, false],
    octave: 3,
    crossFingering: false,
  },
  {
    name: "A7",
    midi: 105,
    solfege: "5..",
    holes: [true, true, false, false, false, true],
    octave: 3,
    crossFingering: false,
  },
];

/** 按唱名查指法；找不到返回 undefined */
export function getNoteBySolfege(solfege: string): TinWhistleNote | undefined {
  return TIN_WHISTLE_NOTES.find((note) => note.solfege === solfege);
}

/** 某个八度的全部唱名（按数据顺序） */
export function getSolfegeInOctave(octave: 1 | 2 | 3): string[] {
  return TIN_WHISTLE_NOTES.filter((note) => note.octave === octave).map((note) => note.solfege);
}
