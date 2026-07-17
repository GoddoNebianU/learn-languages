"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import type { TtsVoice } from "@/shared/constants/preferences";

export type SequentialItem = { text: string; voice: TtsVoice };

/**
 * Sequential audio player: plays a list of texts one after another, advancing
 * to the next item when the current one finishes naturally.
 *
 * Built on top of useAudioPlayer (shares its single <audio> element) by
 * attaching an extra `ended` listener — useAudioPlayer itself is not modified,
 * so every other consumer is unaffected.
 *
 * Each item is synthesized on its own (via the per-item TTS cache in callAI /
 * AiCache), so full-text reading reuses the exact same cached audio as the
 * per-paragraph buttons — re-playing a sequence is cheap.
 *
 * Any single-item action (playSingle / regenerate) deactivates the sequence so
 * it does not keep auto-advancing after a user picks a specific paragraph.
 *
 * Returned state:
 *  - playAll(items)           start sequential playback from item 0
 *  - playSingle(text, voice)  play one item (deactivates the sequence)
 *  - regenerate(text, voice)  force-regenerate one item (deactivates sequence)
 *  - stopAll()                stop playback and clear the sequence
 *  - pause()                  pause the current item
 *  - currentIndex             item currently playing in-sequence (-1 when idle)
 *  - sequentialActive         true while a sequence is in progress
 */
export function useSequentialAudioPlayer() {
  const player = useAudioPlayer();

  const queueRef = useRef<SequentialItem[]>([]);
  const indexRef = useRef(0);
  const activeRef = useRef(false);
  const advanceRef = useRef<() => void>(() => {});
  const [currentIndex, setCurrentIndex] = useState(-1);

  const deactivate = useCallback(() => {
    activeRef.current = false;
    queueRef.current = [];
    indexRef.current = 0;
    setCurrentIndex(-1);
  }, []);

  const advance = useCallback(async () => {
    const next = indexRef.current + 1;
    if (next >= queueRef.current.length) {
      deactivate();
      return;
    }
    indexRef.current = next;
    setCurrentIndex(next);
    const item = queueRef.current[next];
    try {
      await player.speak(item.text, item.voice, false); // reuse cached per-item audio
    } catch {
      deactivate();
    }
  }, [player, deactivate]);

  // Sync latest advance into a ref so the mount-once `ended` listener never
  // goes stale. The write must live in an effect — react-hooks/refs disallows
  // ref writes during render.
  useEffect(() => {
    advanceRef.current = advance;
  });

  // Attach our own `ended` listener (useAudioPlayer already has its own; both fire).
  useEffect(() => {
    const el = player.audioRef.current;
    if (!el) return;
    const onEnded = () => {
      if (activeRef.current) void advanceRef.current();
    };
    el.addEventListener("ended", onEnded);
    return () => el.removeEventListener("ended", onEnded);
    // Mount once: audioRef.current is populated by useAudioPlayer's effect,
    // which is registered before this one (hooks run in call order).
  }, []);

  const playAll = useCallback(
    async (items: SequentialItem[]) => {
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
    },
    [player, deactivate],
  );

  const playSingle = useCallback(
    async (text: string, voice: TtsVoice) => {
      deactivate();
      await player.playOrReplay(text, voice);
    },
    [player, deactivate],
  );

  const regenerate = useCallback(
    async (text: string, voice: TtsVoice) => {
      deactivate();
      await player.speak(text, voice, true);
    },
    [player, deactivate],
  );

  const stopAll = useCallback(() => {
    deactivate();
    player.stop();
  }, [player, deactivate]);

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
