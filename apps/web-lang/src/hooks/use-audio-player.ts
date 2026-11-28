/**
 * Reusable audio playback hook.
 *
 * TTS is synthesized server-side (`synthesizeTts` → base64 → blob) and played
 * through a single HTMLAudioElement. Kept imperative so the memorize, text
 * speaker and dictionary features can share one player instance per page.
 */
import { useEffect, useRef, useState } from "react";

import { getTtsSpeed, DEFAULT_TTS_VOICE, type TtsVoice } from "@/lib/preferences";
import { synthesizeTts } from "@/lib/tts";

export function useAudioPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const speedRef = useRef(getTtsSpeed());
  const lastSpokenTextRef = useRef<string | null>(null);
  const lastSpokenVoiceRef = useRef<TtsVoice>(DEFAULT_TTS_VOICE);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasAudio, setHasAudio] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [speed, setSpeedState] = useState(1);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";
    audio.playbackRate = speedRef.current;
    audioRef.current = audio;
    // Sync the UI speed badge with the persisted preference (client only).
    setSpeedState(speedRef.current);

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration || 0);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const onError = () => {
      if (audio.error?.code !== MediaError.MEDIA_ERR_ABORTED) {
        setError(new Error(audio.error?.message || "Audio playback error"));
      }
      setIsLoading(false);
      setIsPlaying(false);
    };

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.pause();
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    };
  }, []);

  const loadFromBlob = async (blob: Blob): Promise<void> => {
    const audio = audioRef.current;
    if (!audio) return;

    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    const objectUrl = URL.createObjectURL(blob);
    blobUrlRef.current = objectUrl;

    audio.src = objectUrl;
    audio.playbackRate = speedRef.current;

    if (audio.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          audio.removeEventListener("canplay", onReady);
          audio.removeEventListener("error", onErr);
        };
        const onReady = () => {
          cleanup();
          resolve();
        };
        const onErr = () => {
          cleanup();
          reject(new Error("Audio decode failed"));
        };
        audio.addEventListener("canplay", onReady, { once: true });
        audio.addEventListener("error", onErr, { once: true });
      });
    }
  };

  const speak = async (
    text: string,
    voice: TtsVoice = DEFAULT_TTS_VOICE,
    forceRefresh = true
  ): Promise<void> => {
    const audio = audioRef.current;
    if (!audio) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await synthesizeTts(text, voice, forceRefresh);
      if (!result) throw new Error("TTS unavailable");

      const blob = await (await fetch(`data:${result.contentType};base64,${result.audio}`)).blob();
      await loadFromBlob(blob);
      setHasAudio(true);
      lastSpokenTextRef.current = text;
      lastSpokenVoiceRef.current = voice;
      setIsLoading(false);
      await audio.play();
    } catch (caught) {
      setIsLoading(false);
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      const error = caught instanceof Error ? caught : new Error(String(caught));
      setError(error);
      throw error;
    }
  };

  const playUrl = async (url: string): Promise<void> => {
    const audio = audioRef.current;
    if (!audio) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await loadFromBlob(await response.blob());
      setHasAudio(true);
      setIsLoading(false);
      await audio.play();
    } catch (caught) {
      setIsLoading(false);
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      const error = caught instanceof Error ? caught : new Error(String(caught));
      setError(error);
      throw error;
    }
  };

  const replay = async (): Promise<void> => {
    const audio = audioRef.current;
    if (!audio || !blobUrlRef.current) return;
    audio.currentTime = 0;
    await audio.play().catch((caught: unknown) => {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      console.warn("useAudioPlayer: audio.play() failed", caught);
    });
  };

  const playOrReplay = async (text: string, voice: TtsVoice = DEFAULT_TTS_VOICE): Promise<void> => {
    if (
      blobUrlRef.current &&
      lastSpokenTextRef.current === text &&
      lastSpokenVoiceRef.current === voice
    ) {
      await replay();
    } else {
      await speak(text, voice, false);
    }
  };

  const pause = () => {
    audioRef.current?.pause();
  };

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio || !blobUrlRef.current) return;
    if (audio.paused) {
      void audio.play().catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        console.warn("useAudioPlayer: audio.play() failed", caught);
      });
    } else {
      audio.pause();
    }
  };

  const stop = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setCurrentTime(0);
  };

  const reset = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = "";
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setHasAudio(false);
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTime(0);
    setDuration(0);
    setError(null);
  };

  const seek = (time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || 0, time));
  };

  const setVolume = (volume: number) => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, volume));
    }
  };

  const setSpeed = (nextSpeed: number) => {
    speedRef.current = nextSpeed;
    setSpeedState(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  };

  return {
    isPlaying,
    isLoading,
    hasAudio,
    error,
    duration,
    currentTime,
    speed,
    speak,
    playOrReplay,
    playUrl,
    replay,
    pause,
    togglePlayPause,
    stop,
    reset,
    seek,
    setVolume,
    setSpeed,
    audioRef,
  };
}
