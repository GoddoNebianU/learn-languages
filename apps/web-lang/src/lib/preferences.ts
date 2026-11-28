/**
 * 客户端用户偏好设置（localStorage 持久化）。
 *
 * Vite SPA 只在浏览器运行，因此无需 `typeof window` 分支（读取函数仍防御性判断）。
 */

const TTS_SPEED_KEY = "tts-default-speed";
const SRT_AUTOPAUSE_KEY = "srt-autopause-default";

export type TtsVoice = "male" | "female";
export const DEFAULT_TTS_VOICE: TtsVoice = "female";

const DEFAULT_TTS_SPEED = 1;
const MIN_TTS_SPEED = 0.5;
const MAX_TTS_SPEED = 2;

/** TTS 速度预设档位（媒体播放标准档位）。 */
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
  const value = Number(raw);
  if (!Number.isFinite(value)) return DEFAULT_TTS_SPEED;
  return Math.min(MAX_TTS_SPEED, Math.max(MIN_TTS_SPEED, value));
}

export function setTtsSpeed(speed: number): void {
  if (typeof window === "undefined") return;
  const clamped = Math.min(MAX_TTS_SPEED, Math.max(MIN_TTS_SPEED, speed));
  localStorage.setItem(TTS_SPEED_KEY, String(clamped));
}

const DEFAULT_SRT_AUTOPAUSE = true;

export function getSrtAutoPause(): boolean {
  if (typeof window === "undefined") return DEFAULT_SRT_AUTOPAUSE;
  return localStorage.getItem(SRT_AUTOPAUSE_KEY) !== "false";
}

export function setSrtAutoPause(enabled: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SRT_AUTOPAUSE_KEY, String(enabled));
}
