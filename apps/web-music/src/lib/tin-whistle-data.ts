/**
 * D 调哨笛（tin whistle / penny whistle）指法表数据——假定高音（soprano）D 调，
 * 音域 D5 起；低音 D 哨笛整体低一个八度、指法相同。
 *
 * 哨笛是六孔乐器：正面 6 个指孔（左手 3 + 右手 3），无背孔。
 * holes 数组从吹嘴端数起（index 0 = 最靠近吹嘴）。
 *
 * 第一/二八度覆盖全部半音（各 12 音）：半音统一用半孔指法——把下一个要
 * 抬开的孔按住约一半（实际 1/2～2/3，因笛而异，靠耳朵微调）；第二八度
 * 半音与第一八度同形、超吹即可。C♮6 用交叉指法（○●●●○○，个别厂牌略有差异）。
 * 第三八度需强气流超吹，实际可用性因厂牌/乐器而异——指法为社区共识
 * （Chiff & Fipple：D7 ○●●○○○、E7 ●●○●●○、F#7 ●○●●●●、G7 ●●●○○○；
 * A7 参考 Woodwind Fingering Guide 12–|––3）。
 *
 * 半音指法经 5 源交叉核对（2026-08）：Woodwind Fingering Guide tin whistle
 * basic chart（tw_bas_1/2）、Clarke 官方 chromatic fingering chart、Grey Larsen
 * half-hole fingering chart、lonnieezell.github.io/whistle-fingering-chart（data.js）、
 * Chiff & Fipple 社区帖。各家对 G#6/C♮7 另有交叉指法备选（whistle-dependent），
 * 本表只收共识主推的半孔指法。
 */

/** 标准 A4 = 440 Hz */
const A4_FREQ = 440;
/** A4 的 MIDI 音符号 */
const A4_MIDI = 69;

/** 指孔状态：covered 全按 / half 半孔（遮盖约 1/2～2/3）/ open 打开 */
export type HoleState = "covered" | "half" | "open";

export interface TinWhistleNote {
  /** 音名（如 "D5"、"C♮6"） */
  name: string;
  /** MIDI 音符号 */
  midi: number;
  /** 相对 D 大调的唱名（♯1=D#、♭3=F♮、♯4=G#、♭6=A#、♭7=C♮；末尾点数 = 八度，如 "1.." = 第三八度主音） */
  solfege: string;
  /** 6 个指孔，index 0 最靠近吹嘴 */
  holes: HoleState[];
  /** 八度（第三八度 = 强超吹泛音） */
  octave: 1 | 2 | 3;
  /** 交叉指法（C 自然音） */
  crossFingering: boolean;
}

/** MIDI 音符号 → 频率（Hz） */
export function getFrequencyForMidi(midi: number): number {
  return A4_FREQ * Math.pow(2, (midi - A4_MIDI) / 12);
}

/**
 * 指法记号串（● 全按 / ◐ 半孔 / ○ 打开，自吹嘴端数起）→ 6 孔状态数组。
 * 非法记号直接抛错——数据表自带格式自检。
 */
function fingering(notation: string): HoleState[] {
  if (!/^[●◐○]{6}$/.test(notation)) {
    throw new Error(`非法哨笛指法记号：${notation}`);
  }
  return [...notation].map((c) =>
    c === "●" ? "covered" : c === "◐" ? "half" : "open",
  );
}

/** D 调哨笛指法：第一/二八度各 12 半音（半音用半孔）+ 第三八度强超吹（5 音） */
const TIN_WHISTLE_NOTES: TinWhistleNote[] = [
  // === 第一八度 ===
  {
    name: "D5",
    midi: 62,
    solfege: "1",
    holes: fingering("●●●●●●"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "D#5",
    midi: 63,
    solfege: "♯1",
    holes: fingering("●●●●●◐"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "E5",
    midi: 64,
    solfege: "2",
    holes: fingering("●●●●●○"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "F♮5",
    midi: 65,
    solfege: "♭3",
    holes: fingering("●●●●◐○"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "F#5",
    midi: 66,
    solfege: "3",
    holes: fingering("●●●●○○"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "G5",
    midi: 67,
    solfege: "4",
    holes: fingering("●●●○○○"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "G#5",
    midi: 68,
    solfege: "♯4",
    holes: fingering("●●◐○○○"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "A5",
    midi: 69,
    solfege: "5",
    holes: fingering("●●○○○○"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "A#5",
    midi: 70,
    solfege: "♭6",
    holes: fingering("●◐○○○○"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "B5",
    midi: 71,
    solfege: "6",
    holes: fingering("●○○○○○"),
    octave: 1,
    crossFingering: false,
  },
  {
    name: "C♮6",
    midi: 72,
    solfege: "♭7",
    holes: fingering("○●●●○○"),
    octave: 1,
    crossFingering: true,
  },
  {
    name: "C#6",
    midi: 73,
    solfege: "7",
    holes: fingering("○○○○○○"),
    octave: 1,
    crossFingering: false,
  },
  // === 第二八度（超吹） ===
  {
    name: "D6",
    midi: 74,
    solfege: "1.",
    holes: fingering("●●●●●●"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "D#6",
    midi: 75,
    solfege: "♯1.",
    holes: fingering("●●●●●◐"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "E6",
    midi: 76,
    solfege: "2.",
    holes: fingering("●●●●●○"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "F♮6",
    midi: 77,
    solfege: "♭3.",
    holes: fingering("●●●●◐○"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "F#6",
    midi: 78,
    solfege: "3.",
    holes: fingering("●●●●○○"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "G6",
    midi: 79,
    solfege: "4.",
    holes: fingering("●●●○○○"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "G#6",
    midi: 80,
    solfege: "♯4.",
    holes: fingering("●●◐○○○"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "A6",
    midi: 81,
    solfege: "5.",
    holes: fingering("●●○○○○"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "A#6",
    midi: 82,
    solfege: "♭6.",
    holes: fingering("●◐○○○○"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "B6",
    midi: 83,
    solfege: "6.",
    holes: fingering("●○○○○○"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "C♮7",
    midi: 84,
    solfege: "♭7.",
    holes: fingering("◐○○○○○"),
    octave: 2,
    crossFingering: false,
  },
  {
    name: "C#7",
    midi: 85,
    solfege: "7.",
    holes: fingering("○○○○○○"),
    octave: 2,
    crossFingering: false,
  },
  // === 第三八度（强超吹，厂牌差异大） ===
  {
    name: "D7",
    midi: 98,
    solfege: "1..",
    holes: fingering("○●●○○○"),
    octave: 3,
    crossFingering: false,
  },
  {
    name: "E7",
    midi: 100,
    solfege: "2..",
    holes: fingering("●●○●●○"),
    octave: 3,
    crossFingering: false,
  },
  {
    name: "F#7",
    midi: 102,
    solfege: "3..",
    holes: fingering("●○●●●●"),
    octave: 3,
    crossFingering: false,
  },
  {
    name: "G7",
    midi: 103,
    solfege: "4..",
    holes: fingering("●●●○○○"),
    octave: 3,
    crossFingering: false,
  },
  {
    name: "A7",
    midi: 105,
    solfege: "5..",
    holes: fingering("●●○○○●"),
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
  return TIN_WHISTLE_NOTES.filter((note) => note.octave === octave).map(
    (note) => note.solfege,
  );
}
