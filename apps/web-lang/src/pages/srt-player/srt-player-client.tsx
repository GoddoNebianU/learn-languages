import { useEffect, useRef } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, FileText, Pause, Play, RotateCcw, Video } from "lucide-react";

import { Button } from "@goddonebianu/design-system/button";
import { HStack } from "@goddonebianu/design-system/stack";

import { PageHeader } from "@goddonebianu/design-system/page-header";
import { errorMessage } from "@/lib/errors";
import { SubtitleProgressBar } from "@/pages/srt-player/components/subtitle-progress-bar";
import { useFileUpload } from "@/pages/srt-player/hooks/use-file-upload";
import { useSrtPlayerShortcuts } from "@/pages/srt-player/hooks/use-keyboard-shortcuts";
import { useSubtitleSync } from "@/pages/srt-player/hooks/use-subtitle-sync";
import { useVideoSync } from "@/pages/srt-player/hooks/use-video-sync";
import {
  setSrtPlayerToastMessages,
  setVideoRef,
  useSrtPlayerStore,
} from "@/pages/srt-player/stores/srt-player-store";
import { loadSubtitle } from "@/pages/srt-player/utils/subtitle-parser";

const PLAYBACK_RATES = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

export function SrtPlayerClient() {
  const { t } = useTranslation();

  const videoRef = useRef<HTMLVideoElement>(null);
  const { uploadVideo, uploadSubtitle } = useFileUpload();

  const videoUrl = useSrtPlayerStore((state) => state.video.url);
  const subtitleUrl = useSrtPlayerStore((state) => state.subtitle.url);
  const subtitleData = useSrtPlayerStore((state) => state.subtitle.data);
  const currentIndex = useSrtPlayerStore((state) => state.subtitle.currentIndex);
  const isPlaying = useSrtPlayerStore((state) => state.video.isPlaying);
  const playbackRate = useSrtPlayerStore((state) => state.video.playbackRate);
  const autoPause = useSrtPlayerStore((state) => state.controls.autoPause);

  const setVideoUrl = useSrtPlayerStore((state) => state.setVideoUrl);
  const setSubtitleUrl = useSrtPlayerStore((state) => state.setSubtitleUrl);
  const setSubtitleData = useSrtPlayerStore((state) => state.setSubtitleData);
  const togglePlayPause = useSrtPlayerStore((state) => state.togglePlayPause);
  const nextSubtitle = useSrtPlayerStore((state) => state.nextSubtitle);
  const previousSubtitle = useSrtPlayerStore((state) => state.previousSubtitle);
  const restartSubtitle = useSrtPlayerStore((state) => state.restartSubtitle);
  const setPlaybackRate = useSrtPlayerStore((state) => state.setPlaybackRate);
  const toggleAutoPause = useSrtPlayerStore((state) => state.toggleAutoPause);

  useVideoSync(videoRef);
  useSubtitleSync();
  useSrtPlayerShortcuts();

  useEffect(() => {
    setVideoRef(videoRef);
  }, [videoRef]);

  useEffect(() => {
    setSrtPlayerToastMessages({
      uploadVideoAndSubtitleFirst: t("common.uploadVideoAndSubtitleFirst"),
      videoPlaybackFailed: t("common.videoPlaybackFailed"),
    });
  }, [t]);

  useEffect(() => {
    if (!subtitleUrl) return;

    let cancelled = false;

    async function load() {
      try {
        const data = await loadSubtitle(subtitleUrl ?? "");
        if (cancelled) return;
        setSubtitleData(data);
        toast.success(t("srt_player.subtitleLoadSuccess"));
      } catch (error) {
        if (cancelled) return;
        toast.error(errorMessage(error, t("srt_player.subtitleLoadFailed")));
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [t, subtitleUrl, setSubtitleData]);

  const canPlay = Boolean(videoUrl) && Boolean(subtitleUrl) && subtitleData.length > 0;

  const handleError = (error: unknown, fallback: string) => {
    toast.error(errorMessage(error, fallback));
  };

  const handleVideoUpload = () => {
    uploadVideo(
      (url) => {
        setVideoUrl(url);
      },
      (error) => {
        handleError(error, t("srt_player.videoUploadFailed"));
      }
    );
  };

  const handleSubtitleUpload = () => {
    uploadSubtitle(
      (url) => {
        setSubtitleUrl(url);
      },
      (error) => {
        handleError(error, t("srt_player.subtitleUploadFailed"));
      }
    );
  };

  const handlePlaybackRateChange = () => {
    const currentRateIndex = PLAYBACK_RATES.indexOf(playbackRate);
    const nextRateIndex = (currentRateIndex + 1) % PLAYBACK_RATES.length;
    const next = PLAYBACK_RATES[nextRateIndex];
    if (next !== undefined) setPlaybackRate(next);
  };

  const currentSubtitle = currentIndex !== null ? subtitleData[currentIndex] : undefined;

  return (
    <>
      <PageHeader title={t("home.srtPlayer.name")} subtitle={t("home.srtPlayer.description")} />

      <video ref={videoRef} className="mx-auto w-full max-w-4xl" playsInline />

      {canPlay && <SubtitleProgressBar className="mx-auto mt-2 w-full max-w-4xl" />}

      <div className="mx-auto flex h-20 w-full max-w-4xl flex-wrap content-start justify-center overflow-y-auto rounded shadow">
        {currentSubtitle &&
          currentSubtitle.text.split(" ").map((word, i) => (
            <a
              key={i}
              href={`/dictionary?q=${encodeURIComponent(word)}`}
              className="h-fit px-1 hover:cursor-pointer hover:bg-gray-200"
              target="_blank"
              rel="noopener noreferrer"
            >
              {word}
            </a>
          ))}
      </div>

      <div className="mx-auto mt-4 flex w-full max-w-4xl flex-wrap items-center justify-center gap-4">
        <div className="flex items-center gap-3 rounded border-2 border-gray-200 px-3 py-2">
          <Video size={16} />
          <span className="text-sm">{t("srt_player.videoFile")}</span>
          <Button variant="secondary" size="sm" onClick={handleVideoUpload}>
            {t("srt_player.upload")}
          </Button>
        </div>
        <div className="flex items-center gap-3 rounded border-2 border-gray-200 px-3 py-2">
          <FileText size={16} />
          <span className="text-sm">{t("srt_player.subtitleFile")}</span>
          <Button variant="secondary" size="sm" onClick={handleSubtitleUpload}>
            {t("srt_player.upload")}
          </Button>
        </div>
      </div>

      {canPlay && (
        <HStack justify="center" gap={2} className="mt-4">
          <Button variant="secondary" size="sm" onClick={togglePlayPause}>
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            {isPlaying ? t("srt_player.pause") : t("srt_player.play")}
          </Button>
          <Button variant="secondary" size="sm" onClick={previousSubtitle}>
            <ChevronLeft size={16} />
            {t("srt_player.previous")}
          </Button>
          <Button variant="secondary" size="sm" onClick={nextSubtitle}>
            <ChevronRight size={16} />
            {t("srt_player.next")}
          </Button>
          <Button variant="secondary" size="sm" onClick={restartSubtitle}>
            <RotateCcw size={16} />
            {t("srt_player.restart")}
          </Button>
          <Button variant="secondary" size="sm" onClick={handlePlaybackRateChange}>
            {playbackRate}x
          </Button>
          <Button variant={autoPause ? "default" : "secondary"} size="sm" onClick={toggleAutoPause}>
            {t("srt_player.autoPause", {
              enabled: autoPause ? t("srt_player.on") : t("srt_player.off"),
            })}
          </Button>
        </HStack>
      )}
    </>
  );
}
