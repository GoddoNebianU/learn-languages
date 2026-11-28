import { useEffect, useRef, useState } from "react";
import {
  RECORDER_ATTACK_S,
  RECORDER_NOTE_DURATION_MS,
  RECORDER_NOTE_GAP_MS,
  RECORDER_PEAK_GAIN,
  RECORDER_RELEASE_RAMP_S,
} from "./config";
import { delay } from "./utils";

interface UseSequencePlayerOptions {
  /** 把音序里的唱名解析为频率（Hz）；无法解析的项会被跳过 */
  getFrequency: (note: string) => number | null;
}

/**
 * 音序回放——竖笛/哨笛页共用：正向 + 反向各播一遍（回声式），
 * 三角波 + attack/sustain/release 增益包络（复用竖笛回放参数，唯一真源 config.ts）。
 */
export function useSequencePlayer({ getFrequency }: UseSequencePlayerOptions) {
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const stop = () => {
    playingRef.current = false;
    setPlaying(false);
    if (audioCtxRef.current) {
      audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
  };

  const play = async (notes: string[]) => {
    const freqs = notes
      .map((note) => getFrequency(note))
      .filter((f): f is number => f !== null);
    if (freqs.length === 0 || playingRef.current) return;

    playingRef.current = true;
    setPlaying(true);

    const ctx = new AudioContext();
    audioCtxRef.current = ctx;

    const sequence = [...freqs, ...freqs.slice().reverse()];

    for (const freq of sequence) {
      if (!playingRef.current) break;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.value = freq;

      const now = ctx.currentTime;
      const durationS = RECORDER_NOTE_DURATION_MS / 1000;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(
        RECORDER_PEAK_GAIN,
        now + RECORDER_ATTACK_S,
      );
      gain.gain.setValueAtTime(
        RECORDER_PEAK_GAIN,
        now + durationS - RECORDER_RELEASE_RAMP_S,
      );
      gain.gain.linearRampToValueAtTime(0, now + durationS);

      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationS);

      await delay(RECORDER_NOTE_DURATION_MS + RECORDER_NOTE_GAP_MS);
    }

    stop();
  };

  // 卸载时中止播放并释放 AudioContext
  useEffect(() => {
    return () => {
      playingRef.current = false;
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    };
  }, []);

  return { playing, play, stop };
}
