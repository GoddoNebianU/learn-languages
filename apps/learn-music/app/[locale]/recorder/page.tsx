"use client";

import { ArrowLeft, Delete, Trash2, Play, Square } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useState, useRef } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { RecorderFingering } from "@/components/RecorderFingering";
import {
  KEY_NAMES,
  getNoteIndexForKey,
  getSolfegeForKey,
  getFrequencyForNoteIndex,
} from "@/lib/recorderData";
import {
  RECORDER_ATTACK_S,
  RECORDER_NOTE_DURATION_MS,
  RECORDER_NOTE_GAP_MS,
  RECORDER_PEAK_GAIN,
  RECORDER_RELEASE_RAMP_S,
} from "@/lib/config";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Text } from "@goddonebianu/design-system/text";

const MAJOR_SCALE = ["1", "2", "3", "4", "5", "6", "7"];
const NATURAL_MINOR = ["1", "2", "s2", "4", "5", "s5", "s6"];
const PENTATONIC = ["1", "2", "3", "5", "6"];

export default function RecorderPage() {
  const t = useTranslations("recorder");
  const tCommon = useTranslations("common");
  const [keyIndex, setKeyIndex] = useState(0);
  const [solfegeSeq, setSolfegeSeq] = useState<string[]>([]);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const noteIndexes = solfegeSeq
    .map((s) => getNoteIndexForKey(keyIndex, s))
    .filter((n): n is number => n !== null);

  const availableSolfege = getSolfegeForKey(keyIndex);

  const addNote = (s: string) => {
    setSolfegeSeq((prev) => [...prev, s]);
  };

  const removeLast = () => {
    setSolfegeSeq((prev) => prev.slice(0, -1));
  };

  const clearAll = () => {
    setSolfegeSeq([]);
  };

  const loadPreset = (notes: string[]) => {
    setSolfegeSeq(notes);
  };

  const stopPlaying = () => {
    playingRef.current = false;
    setPlaying(false);
    if (audioCtxRef.current) {
      audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
  };

  const playNotes = async () => {
    if (noteIndexes.length === 0 || playingRef.current) return;

    playingRef.current = true;
    setPlaying(true);

    const ctx = new AudioContext();
    audioCtxRef.current = ctx;

    const sequence = [...noteIndexes, ...noteIndexes.slice().reverse()];

    for (let i = 0; i < sequence.length; i++) {
      if (!playingRef.current) break;

      const freq = getFrequencyForNoteIndex(sequence[i]);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.value = freq;

      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(RECORDER_PEAK_GAIN, now + RECORDER_ATTACK_S);
      gain.gain.setValueAtTime(
        RECORDER_PEAK_GAIN,
        now + RECORDER_NOTE_DURATION_MS / 1000 - RECORDER_RELEASE_RAMP_S
      );
      gain.gain.linearRampToValueAtTime(0, now + RECORDER_NOTE_DURATION_MS / 1000);

      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + RECORDER_NOTE_DURATION_MS / 1000);

      await new Promise<void>((r) =>
        setTimeout(r, RECORDER_NOTE_DURATION_MS + RECORDER_NOTE_GAP_MS)
      );
    }

    stopPlaying();
  };

  return (
    <div className="min-h-screen bg-background-secondary">
      <header className="border-b border-border bg-card shadow-sm">
        <Container size="2xl" padding="sm" className="flex h-14 items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/">
                <ArrowLeft className="h-4 w-4" />
                {tCommon("back")}
              </Link>
            </Button>
            <Heading level="h3">{t("title")}</Heading>
          </div>
          <LanguageSwitcher />
        </Container>
      </header>

      <Container size="2xl" padding="sm" className="py-6">
        <div className="flex flex-col gap-4">
          <Card padding="md">
            <div className="flex flex-col gap-3">
              <Text as="label" size="sm" weight="medium" tone="muted">
                {t("key")}
              </Text>
              <div className="flex flex-wrap gap-1.5">
                {KEY_NAMES.map((name, idx) => (
                  <Button
                    key={name}
                    size="sm"
                    variant={keyIndex === idx ? "default" : "secondary"}
                    selected={keyIndex === idx}
                    onClick={() => {
                      setKeyIndex(idx);
                      setSolfegeSeq([]);
                    }}
                  >
                    {name}
                  </Button>
                ))}
              </div>
            </div>
          </Card>

          <Card padding="md">
            <div className="flex flex-col gap-3">
              <Text as="label" size="sm" weight="medium" tone="muted">
                {t("solfege")}
              </Text>

              <div className="flex flex-wrap gap-1.5">
                {availableSolfege.lower.map((s) => (
                  <Button
                    key={s}
                    size="sm"
                    variant="secondary"
                    className="text-xs"
                    onClick={() => addNote(s)}
                  >
                    {s}
                  </Button>
                ))}
                {availableSolfege.base.map((s) => (
                  <Button key={s} size="sm" variant="secondary" onClick={() => addNote(s)}>
                    {s}
                  </Button>
                ))}
                {availableSolfege.upper.map((s) => (
                  <Button
                    key={s}
                    size="sm"
                    variant="secondary"
                    className="text-xs"
                    onClick={() => addNote(s)}
                  >
                    {s}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={solfegeSeq.join(" ")}
                  placeholder={t("noNotes")}
                  className="min-h-[2.5rem] flex-1"
                />
                <IconButton
                  icon={<Delete className="h-4 w-4" />}
                  tone="muted"
                  onClick={removeLast}
                  disabled={solfegeSeq.length === 0}
                  title={t("backspace")}
                />
                <IconButton
                  icon={<Trash2 className="h-4 w-4" />}
                  tone="danger"
                  onClick={clearAll}
                  disabled={solfegeSeq.length === 0}
                  title={t("clear")}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">{t("presets")}:</span>
                <Button size="sm" variant="outline" onClick={() => loadPreset(MAJOR_SCALE)}>
                  {t("majorScale")}
                </Button>
                <Button size="sm" variant="outline" onClick={() => loadPreset(NATURAL_MINOR)}>
                  {t("minorScale")}
                </Button>
                <Button size="sm" variant="outline" onClick={() => loadPreset(PENTATONIC)}>
                  {t("pentatonic")}
                </Button>
              </div>
            </div>
          </Card>

          <Card padding="md">
            <Button
              variant={playing ? "destructive" : "default"}
              disabled={!playing && noteIndexes.length === 0}
              onClick={playing ? stopPlaying : playNotes}
            >
              {playing ? (
                <>
                  <Square className="h-4 w-4" />
                  {t("stop")}
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  {t("play")}
                </>
              )}
            </Button>
          </Card>

          <Card padding="md">
            {noteIndexes.length > 0 ? (
              <RecorderFingering noteIndexes={noteIndexes} keyIndex={keyIndex} />
            ) : (
              <div className="py-8 text-center text-sm text-muted-foreground">{t("noNotes")}</div>
            )}
          </Card>
        </div>
      </Container>
    </div>
  );
}
