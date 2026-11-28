import { useState } from "react";
import { PitchDetector } from "pitchy";
import {
  AUDIO_FILE_FPS,
  MIN_VOLUME_DECIBELS_A,
  PITCH_DETECTOR_WINDOW,
  PITCH_SMOOTHING_ATTENUATION_COEFFICIENT,
  PITCH_SMOOTHING_WINDOW,
} from "./config";
import { smoothPitchBuffer } from "./math";

interface UseAudioFilePitchOptions {
  /** 拉取/解码/分析失败时调用。 */
  onError?: (e: unknown) => void;
}

export function useAudioFilePitch(
  url: string,
  options?: UseAudioFilePitchOptions,
) {
  const [pitchList, setPitchList] = useState<number[]>([]);

  const aInit = () => {
    (async () => {
      try {
        const audioContext = new AudioContext();

        // 拉取解码
        const res = await fetch(url);
        const arrayBuffer = await res.arrayBuffer();
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

        const channelData = audioBuffer.getChannelData(0);
        const sampleRate = audioBuffer.sampleRate;

        // 时间步长
        const targetFPS = AUDIO_FILE_FPS;
        const hop = sampleRate / targetFPS; // 每帧间隔（采样点）

        // pitchy 检测器
        const detector = PitchDetector.forFloat32Array(PITCH_DETECTOR_WINDOW);
        detector.minVolumeDecibels = MIN_VOLUME_DECIBELS_A;
        const input = new Float32Array(detector.inputLength);

        const pitches: number[] = [];

        // 按时间均匀采样
        for (
          let pos = 0;
          pos + detector.inputLength < channelData.length;
          pos += hop
        ) {
          const start = Math.floor(pos);
          input.set(channelData.subarray(start, start + detector.inputLength));

          const [pitch] = detector.findPitch(input, sampleRate);
          pitches.push(pitch || 0);
        }

        const ph: Array<number> = [];

        for (let i = 0; i < pitches.length; i++) {
          pitches[i] = smoothPitchBuffer(
            ph,
            pitches[i]!,
            PITCH_SMOOTHING_WINDOW,
            PITCH_SMOOTHING_ATTENUATION_COEFFICIENT,
          );
        }

        setPitchList(pitches);
      } catch (e) {
        // fetch 拒绝 / decodeAudioData 抛错 / 分析失败 —— 不再静默。
        console.error(
          "useAudioFilePitch: failed to fetch / decode / analyze",
          e,
        );
        options?.onError?.(e);
      }
    })();
  };

  return { pitchList, aInit };
}
