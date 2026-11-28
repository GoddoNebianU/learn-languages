import { useEffect, useRef } from "react";

import {
  clearAutoPauseTimeout,
  markAutoPaused,
  setAutoPauseTimeout,
  useSrtPlayerStore,
} from "@/pages/srt-player/stores/srt-player-store";

export function useSubtitleSync() {
  const lastIndexRef = useRef<number | null>(null);

  const subtitleData = useSrtPlayerStore((state) => state.subtitle.data);
  const isPlaying = useSrtPlayerStore((state) => state.video.isPlaying);
  const autoPause = useSrtPlayerStore((state) => state.controls.autoPause);
  const playbackRate = useSrtPlayerStore((state) => state.video.playbackRate);
  const currentTime = useSrtPlayerStore((state) => state.video.currentTime);

  const setCurrentSubtitle = useSrtPlayerStore((state) => state.setCurrentSubtitle);
  const pause = useSrtPlayerStore((state) => state.pause);

  const scheduleAutoPause = () => {
    if (!autoPause || !isPlaying) {
      clearAutoPauseTimeout();
      return;
    }

    const currentTimeNow = useSrtPlayerStore.getState().video.currentTime;
    const currentIndexNow = useSrtPlayerStore.getState().subtitle.currentIndex;

    if (currentIndexNow === null) return;
    const subtitle = subtitleData[currentIndexNow];
    if (!subtitle) return;

    const timeUntilEnd = subtitle.end - currentTimeNow;
    if (timeUntilEnd <= 0) return;

    const realTimeUntilPause = timeUntilEnd / playbackRate;

    clearAutoPauseTimeout();

    setAutoPauseTimeout(
      setTimeout(() => {
        setAutoPauseTimeout(null);
        markAutoPaused();
        pause();
      }, realTimeUntilPause * 1000)
    );
  };

  useEffect(() => {
    if (!subtitleData || subtitleData.length === 0) {
      setCurrentSubtitle("", null);
      lastIndexRef.current = null;
      return;
    }

    let newIndex: number | null = null;

    for (let i = 0; i < subtitleData.length; i++) {
      const subtitle = subtitleData[i];
      if (!subtitle) continue;
      if (currentTime >= subtitle.start && currentTime <= subtitle.end) {
        newIndex = i;
        break;
      }
    }

    if (newIndex === null) {
      for (let i = subtitleData.length - 1; i >= 0; i--) {
        const subtitle = subtitleData[i];
        if (!subtitle) continue;
        if (currentTime >= subtitle.end) {
          const next = subtitleData[i + 1];
          if (!next || currentTime < next.start) {
            newIndex = i;
          }
          break;
        }
      }
    }

    if (newIndex !== lastIndexRef.current) {
      lastIndexRef.current = newIndex;
      const subtitle = newIndex === null ? undefined : subtitleData[newIndex];
      if (subtitle) {
        setCurrentSubtitle(subtitle.text, newIndex);
      } else {
        setCurrentSubtitle("", null);
      }
    }
  }, [subtitleData, currentTime, setCurrentSubtitle, autoPause]);

  useEffect(() => {
    scheduleAutoPause();
  }, [isPlaying, autoPause, scheduleAutoPause]);

  useEffect(() => {
    if (isPlaying && autoPause) {
      scheduleAutoPause();
    }
  }, [playbackRate, currentTime, autoPause, isPlaying, scheduleAutoPause]);

  useEffect(() => {
    return () => {
      clearAutoPauseTimeout();
    };
  }, []);
}
