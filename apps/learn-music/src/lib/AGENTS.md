# src/lib — 业务逻辑与音频流水线

Scope: src/lib/**（音频合成、音高检测、钢琴键映射、canvas 绘图、数学工具、配置——全部非 UI 逻辑）。冲突时本文件优先于 app AGENTS.md（L1）。

## 概览

所有非 UI 逻辑：音频合成、音高检测、钢琴键映射、canvas 绘图、数学工具、配置。Hook（`useMicPitch`、`useAudioFilePitch`）与纯工具函数同置于此——无单独 hooks 目录。

## 文件

| 文件                   | 职责                                                                                                                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `audio.ts`             | `playRandomKey`（多谐波合成 + ADSR）、`findNearestKey`、`nearestFrameIndex`                                                                                                                                |
| `piano.ts`             | `PIANO_KEYS` 数组（88 键 A0–C8）、`PianoKey` interface、`getKeyByFreq`（二分查找）、`getFreqOfKey`                                                                                                         |
| `canvas.ts`            | `mCanvasDraw`（麦克风下落方块）、`aCanvasDraw`（音频文件下落方块）、键 index 辅助函数                                                                                                                      |
| `config.ts`            | 所有魔数——键域（C2–B6）、canvas 尺寸（1440×380）、方块大小、FPS、阈值                                                                                                                                      |
| `recorderData.ts`      | 竖琴指法：`KEY_NAMES`（12 键）、`KEY_SOLFEGE`（12×27 映射）、sprite 布局常量、`getNoteIndexForKey`、`getSolfegeForKey`、`getFrequencyForNoteIndex`                                                         |
| `tinWhistleData.ts`    | 哨笛指法：`TIN_WHISTLE_NOTES`（D 调 29 音 × 6 孔，前两八度全半音 + 第三八度强超吹）、`HoleState`（全按/半孔/打开）、`TinWhistleNote` 接口、`getFrequencyForMidi`、`getNoteBySolfege`、`getSolfegeInOctave` |
| `useNoteSequence.ts`   | Hook——音序构建状态（加音/退格/清空/预设），竖笛/哨笛页共用                                                                                                                                                 |
| `useSequencePlayer.ts` | Hook——音序回声式回放（正向+反向、三角波+ADSR 包络），竖笛/哨笛页共用                                                                                                                                       |
| `useMicPitch.ts`       | Hook——麦克风输入 → 经 `pitchy` 库实时音高（RAF 循环、dB 阈值门控）                                                                                                                                         |
| `useAudioFilePitch.ts` | Hook——音频文件 URL → 经 `pitchy` 离线音高提取                                                                                                                                                              |
| `math.ts`              | `emaStep`——指数移动平均（精度平滑，α=0.07）                                                                                                                                                                |
| `utils.ts`             | `delay`——基于 Promise 的 setTimeout                                                                                                                                                                        |

## 依赖图

```
config.ts ← piano.ts（键数）
config.ts ← canvas.ts（尺寸、方块大小、FPS）
config.ts ← audio.ts（练习音域）
piano.ts  ← audio.ts（按频率查键）
audio.ts  ← PitchPracticePage（playRandomKey）
canvas.ts ← PitchEchoPage（mCanvasDraw, aCanvasDraw）
useMicPitch.ts    ← PitchEchoPage
useAudioFilePitch ← PitchEchoPage
recorderData.ts   ← RecorderFingering（sprite 常量）、RecorderPage（音名/唱名查找、频率）
tinWhistleData.ts ← TinWhistleFingering（指法渲染）、TinWhistlePage（唱名查找、频率）
useNoteSequence.ts、useSequencePlayer.ts ← RecorderPage、TinWhistlePage（经 NoteSequenceCard 组合；回放包络来自 config.ts）
globalStore.ts    ← useMicPitch（dbThreshold）、PitchEchoPage（dbThreshold + setter）
```

## 约定

- `config.ts` 是所有可调参数的唯一真源——别处不许出现魔数。
- canvas 绘图在固定像素坐标系（`CANVAS_WIDTH`×`CANVAS_HEIGHT`）进行——显示缩放纯靠 `MyCanvas` 的 CSS。
- `findNearestKey` 对静音/无匹配返回 `0`（不是 null）——键 index 0 是未用哨兵。
- 方块队列模式：push 新方块、每帧自增 y、离屏时 splice。
- `cn` 来自 `@goddonebianu/design-system/cn`（clsx + tailwind-merge）——用这个，不要裸 `clsx` 或模板字符串。
- `recorderData.ts` 的 sprite 布局常量（`COL_X_OFFSET`、`COL_WIDTH`、`DIAGRAM_Y` 等）与 `public/recorder/zhifa.png` 像素位置 1:1 对应——不可独立改动。

## 备注

- `audio.ts` 的 `PRACTICE_RANGE` 是一个自执行 IIFE，生成 C5 到 C6 的音名。
- `playRandomKey` 先把音域内所有音播一遍，再走 Root-Root-Target 模式——这是有意为之的听练设计（不是 bug）。
- `WHITE_KEY_COUNT` 与 `BLACK_KEY_COUNT` 由 `KEY_COUNT` 派生（必须能被 12 整除）。
- `useMicPitch` 用 requestAnimationFrame 循环，dB 阈值来自 Zustand store。
