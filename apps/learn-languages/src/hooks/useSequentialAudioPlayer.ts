"use client";

import { useEffect, useRef, useState } from "react";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import type { TtsVoice } from "@/shared/constants/preferences";

export type SequentialItem = { text: string; voice: TtsVoice };

/**
 * 顺序播放器：把一组文本逐条播放，当前一条自然结束时自动前进到下一条。
 *
 * 基于 useAudioPlayer 构建（共享其单个 <audio> 元素），做法是额外附加一个
 * `ended` 监听器——useAudioPlayer 本身不做改动，因此其他所有消费方不受影响。
 *
 * 每条都各自独立合成（经 callAI / learn-ai 服务的逐条 TTS 缓存），所以整段朗读与逐段
 * 按钮复用的是完全相同的缓存音频——重放一个序列代价很低。
 *
 * 任何单条操作（playSingle / regenerate）都会停用序列，这样用户选定某个段落后
 * 就不会继续自动前进。
 *
 * 返回的 state：
 *  - playAll(items)           从第 0 条开始顺序播放
 *  - playSingle(text, voice)  播放单条（停用序列）
 *  - regenerate(text, voice)  强制重新生成单条（停用序列）
 *  - stopAll()                停止播放并清空序列
 *  - pause()                  暂停当前条
 *  - currentIndex             序列中正在播放的条目（空闲时为 -1）
 *  - sequentialActive         序列进行中为 true
 */
export function useSequentialAudioPlayer() {
  const player = useAudioPlayer();

  const queueRef = useRef<SequentialItem[]>([]);
  const indexRef = useRef(0);
  const activeRef = useRef(false);
  const advanceRef = useRef<() => void>(() => {});
  const [currentIndex, setCurrentIndex] = useState(-1);

  const deactivate = () => {
    activeRef.current = false;
    queueRef.current = [];
    indexRef.current = 0;
    setCurrentIndex(-1);
  };

  const advance = async () => {
    const next = indexRef.current + 1;
    if (next >= queueRef.current.length) {
      deactivate();
      return;
    }
    indexRef.current = next;
    setCurrentIndex(next);
    const item = queueRef.current[next];
    try {
      await player.speak(item.text, item.voice, false); // 复用逐条缓存的音频
    } catch {
      deactivate();
    }
  };

  // 把最新的 advance 同步到 ref，使挂载一次的 `ended` 监听器永不过时。写入必须
  // 放在 effect 里——react-hooks/refs 禁止在渲染期间写 ref。
  useEffect(() => {
    advanceRef.current = advance;
  });

  // 附加自己的 `ended` 监听器（useAudioPlayer 已有自己的；两个都会触发）。
  useEffect(() => {
    const el = player.audioRef.current;
    if (!el) return;
    const onEnded = () => {
      if (activeRef.current) void advanceRef.current();
    };
    el.addEventListener("ended", onEnded);
    return () => el.removeEventListener("ended", onEnded);
    // 仅挂载一次：audioRef.current 由 useAudioPlayer 的 effect 填充，而该 effect
    // 先于本 effect 注册（hook 按调用顺序执行）。
  }, []);

  const playAll = async (items: SequentialItem[]) => {
    if (items.length === 0) return;
    player.stop();
    queueRef.current = items;
    indexRef.current = 0;
    activeRef.current = true;
    setCurrentIndex(0);
    try {
      await player.speak(items[0].text, items[0].voice, false);
    } catch {
      deactivate();
    }
  };

  const playSingle = async (text: string, voice: TtsVoice) => {
    deactivate();
    await player.playOrReplay(text, voice);
  };

  const regenerate = async (text: string, voice: TtsVoice) => {
    deactivate();
    await player.speak(text, voice, true);
  };

  const stopAll = () => {
    deactivate();
    player.stop();
  };

  return {
    isPlaying: player.isPlaying,
    isLoading: player.isLoading,
    error: player.error,
    playAll,
    playSingle,
    regenerate,
    stopAll,
    pause: player.pause,
    setSpeed: player.setSpeed,
    currentIndex,
    sequentialActive: currentIndex >= 0,
  };
}
