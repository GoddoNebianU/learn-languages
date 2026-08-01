/**
 * 客户端用户偏好设置（localStorage 持久化）。
 *
 * 这些偏好仅在浏览器端使用，服务端读取时返回默认值。
 * 设置页 (`/settings`) 写入，各功能模块在初始化时读取作为默认值。
 */

const TTS_SPEED_KEY = "tts-default-speed";
const SRT_AUTOPAUSE_KEY = "srt-autopause-default";

/**
 * TTS 音色性别。
 * - 课程对话行 / 文章可标记 `gender: "male" | "female"`，男性朗读用 male，女性用 female。
 * - 未标记（词汇、语法、整段对话、词典、翻译等）一律取 DEFAULT_TTS_VOICE (female)。
 * - 无论男女都保持 young adult。
 */
export type TtsVoice = "male" | "female";
export const DEFAULT_TTS_VOICE: TtsVoice = "female";

/** TTS 默认播放速度 */
export const DEFAULT_TTS_SPEED = 1;
export const MIN_TTS_SPEED = 0.5;
export const MAX_TTS_SPEED = 2;

/** TTS 速度预设档位（媒体播放标准档位） */
export const TTS_SPEED_OPTIONS = [
  { value: 0.5, label: "0.5×" },
  { value: 0.75, label: "0.75×" },
  { value: 1, label: "1×" },
  { value: 1.25, label: "1.25×" },
  { value: 1.5, label: "1.5×" },
  { value: 1.75, label: "1.75×" },
  { value: 2, label: "2×" },
] as const;

export function getTtsSpeed(): number {
  if (typeof window === "undefined") return DEFAULT_TTS_SPEED;
  const raw = localStorage.getItem(TTS_SPEED_KEY);
  if (raw === null) return DEFAULT_TTS_SPEED;
  const val = Number(raw);
  if (!Number.isFinite(val)) return DEFAULT_TTS_SPEED;
  return Math.min(MAX_TTS_SPEED, Math.max(MIN_TTS_SPEED, val));
}

export function setTtsSpeed(speed: number): void {
  if (typeof window === "undefined") return;
  const clamped = Math.min(MAX_TTS_SPEED, Math.max(MIN_TTS_SPEED, speed));
  localStorage.setItem(TTS_SPEED_KEY, String(clamped));
}

/** SRT 播放器自动暂停默认开关 */
export const DEFAULT_SRT_AUTOPAUSE = true;

export function getSrtAutoPause(): boolean {
  if (typeof window === "undefined") return DEFAULT_SRT_AUTOPAUSE;
  return localStorage.getItem(SRT_AUTOPAUSE_KEY) !== "false";
}

export function setSrtAutoPause(enabled: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SRT_AUTOPAUSE_KEY, String(enabled));
}
