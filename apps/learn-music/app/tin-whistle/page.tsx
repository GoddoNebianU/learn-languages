"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { TinWhistleFingering } from "@/components/TinWhistleFingering";
import {
  RECORDER_ATTACK_S,
  RECORDER_NOTE_DURATION_MS,
  RECORDER_PEAK_GAIN,
  RECORDER_RELEASE_RAMP_S,
} from "@/lib/config";
import { TIN_WHISTLE_NOTES, getFrequencyForMidi } from "@/lib/tinWhistleData";
import type { TinWhistleNote } from "@/lib/tinWhistleData";
import { Badge } from "@goddonebianu/design-system/badge";
import { Card } from "@goddonebianu/design-system/card";
import { cn } from "@goddonebianu/design-system/cn";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";
import { Text } from "@goddonebianu/design-system/text";

export default function TinWhistlePage() {
  const t = useTranslations("tinWhistle");
  const [selected, setSelected] = useState<TinWhistleNote>(TIN_WHISTLE_NOTES[0]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // 卸载时关闭共享 AudioContext（点击之间复用，不重复创建）
  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    };
  }, []);

  // 复用竖笛回放包络：三角波 + attack/sustain/release 增益曲线
  const playNote = async (midi: number) => {
    const ctx = audioCtxRef.current ?? new AudioContext();
    audioCtxRef.current = ctx;

    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.value = getFrequencyForMidi(midi);

    const now = ctx.currentTime;
    const durationS = RECORDER_NOTE_DURATION_MS / 1000;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(RECORDER_PEAK_GAIN, now + RECORDER_ATTACK_S);
    gain.gain.setValueAtTime(RECORDER_PEAK_GAIN, now + durationS - RECORDER_RELEASE_RAMP_S);
    gain.gain.linearRampToValueAtTime(0, now + durationS);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationS);
  };

  const handleSelect = (note: TinWhistleNote) => {
    setSelected(note);
    playNote(note.midi);
  };

  const renderTile = (note: TinWhistleNote) => {
    const isSelected = selected === note;
    return (
      <button
        key={note.name}
        type="button"
        aria-pressed={isSelected}
        onClick={() => handleSelect(note)}
        className={cn(
          "flex flex-col items-center gap-1.5 rounded-lg border p-2 transition-colors",
          isSelected
            ? "border-primary ring-2 ring-primary"
            : "border-border hover:border-primary/50 hover:bg-muted/50"
        )}
      >
        <TinWhistleFingering note={note} />
        <span className="text-xs font-medium">{note.name}</span>
        <span className="text-xs text-muted-foreground">{note.solfege}</span>
      </button>
    );
  };

  return (
    <Container size="2xl" padding="sm" className="py-6">
      <div className="flex flex-col gap-4">
        <Heading level="h1">{t("title")}</Heading>
        <Text size="sm" tone="muted">
          {t("clickHint")}
        </Text>

        <Card padding="md">
          <div className="flex flex-col gap-3">
            <Text as="label" size="sm" weight="medium" tone="muted">
              {t("firstOctave")}
            </Text>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {TIN_WHISTLE_NOTES.filter((note) => !note.overblown).map(renderTile)}
            </div>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex flex-col gap-3">
            <Text as="label" size="sm" weight="medium" tone="muted">
              {t("secondOctave")}
            </Text>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {TIN_WHISTLE_NOTES.filter((note) => note.overblown).map(renderTile)}
            </div>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex flex-col items-center gap-6 md:flex-row">
            <TinWhistleFingering note={selected} size="lg" />
            <div className="flex flex-col items-center gap-1.5 md:items-start">
              <Heading level="h3">{selected.name}</Heading>
              <Text size="sm">{selected.solfege}</Text>
              <Text size="sm" tone="muted">
                ≈ {getFrequencyForMidi(selected.midi).toFixed(2)} Hz
              </Text>
              {(selected.overblown || selected.crossFingering) && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selected.overblown && (
                    <Badge variant="primary" size="sm">
                      {t("overblown")}
                    </Badge>
                  )}
                  {selected.crossFingering && (
                    <Badge variant="primary" size="sm">
                      {t("crossFingering")}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
    </Container>
  );
}
