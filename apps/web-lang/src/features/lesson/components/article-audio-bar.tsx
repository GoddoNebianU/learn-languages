import { Pause, Play } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";

import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Range } from "@goddonebianu/design-system/range";

import { LESSON_SPEED_OPTIONS, type TtsControls } from "@/features/lesson/types";

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Article audio bar: play/pause + draggable progress + time + speed presets.
 * It only controls the audio already loaded by `useAudioPlayer`; synthesis is
 * still owned by `SpeakButtons`.
 */
export function ArticleAudioBar({ tts }: { tts: TtsControls }) {
  const { t } = useTranslation();
  const { isPlaying, hasAudio, currentTime, duration, speed } = tts;
  const maxDuration = duration > 0 ? duration : 1;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-gray-50 px-3 py-2">
      <IconButton
        size={28}
        onClick={tts.togglePlayPause}
        disabled={!hasAudio}
        aria-label={isPlaying ? t("courses.lesson.pauseAudio") : t("common.playAudio")}
        className="text-primary-600"
      >
        {isPlaying ? <Pause size={16} /> : <Play size={16} />}
      </IconButton>

      <span className="text-xs whitespace-nowrap text-gray-500 tabular-nums">
        {formatTime(currentTime)} / {formatTime(duration)}
      </span>

      <Range
        className="min-w-32 flex-1"
        value={Math.min(currentTime, maxDuration)}
        min={0}
        max={maxDuration}
        step={0.1}
        disabled={!hasAudio}
        onChange={tts.seek}
        aria-label={t("courses.lesson.audioProgress")}
      />

      <div
        role="group"
        aria-label={t("courses.lesson.playbackSpeed")}
        className="flex shrink-0 items-center gap-1"
      >
        {LESSON_SPEED_OPTIONS.map((rate) => (
          <button
            key={rate}
            type="button"
            onClick={() => tts.setSpeed(rate)}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
              speed === rate
                ? "bg-primary-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {rate}×
          </button>
        ))}
      </div>
    </div>
  );
}
