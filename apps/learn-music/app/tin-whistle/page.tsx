"use client";

import { Play, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { NoteSequenceCard } from "@/components/NoteSequenceCard";
import type { NoteGroup, NotePreset } from "@/components/NoteSequenceCard";
import { TinWhistleFingering } from "@/components/TinWhistleFingering";
import { getFrequencyForMidi, getNoteBySolfege, getSolfegeInOctave } from "@/lib/tinWhistleData";
import type { TinWhistleNote } from "@/lib/tinWhistleData";
import { useNoteSequence } from "@/lib/useNoteSequence";
import { useSequencePlayer } from "@/lib/useSequencePlayer";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";

// 高音 D 调哨笛：D 大调 = 全开 1–7；G 大调从 4（G5）起，经 ♭7（C♮6 交叉指法）跨入第二八度
const D_MAJOR_SCALE = ["1", "2", "3", "4", "5", "6", "7"];
const G_MAJOR_SCALE = ["4", "5", "6", "♭7", "1.", "2.", "3."];
const PENTATONIC = ["1", "2", "3", "5", "6"];
const TWO_OCTAVE_SCALE = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "1.",
  "2.",
  "3.",
  "4.",
  "5.",
  "6.",
  "7.",
  "1..",
];

export default function TinWhistlePage() {
  const t = useTranslations("tinWhistle");
  const { seq, addNote, removeLast, clearAll, loadPreset } = useNoteSequence();
  const { playing, play, stop } = useSequencePlayer({
    getFrequency: (s) => {
      const note = getNoteBySolfege(s);
      return note ? getFrequencyForMidi(note.midi) : null;
    },
  });

  const notes = seq
    .map((s) => getNoteBySolfege(s))
    .filter((n): n is TinWhistleNote => n !== undefined);

  const groups: NoteGroup[] = [
    { label: t("firstOctave"), notes: getSolfegeInOctave(1) },
    { label: t("secondOctave"), notes: getSolfegeInOctave(2), compact: true },
    { label: t("thirdOctave"), notes: getSolfegeInOctave(3), compact: true },
  ];

  const presets: NotePreset[] = [
    { label: t("dMajor"), notes: D_MAJOR_SCALE },
    { label: t("gMajor"), notes: G_MAJOR_SCALE },
    { label: t("pentatonic"), notes: PENTATONIC },
    { label: t("twoOctaveScale"), notes: TWO_OCTAVE_SCALE },
  ];

  const handleToggle = () => {
    if (playing) {
      stop();
    } else {
      play(seq);
    }
  };

  return (
    <Container size="2xl" padding="sm" className="py-6">
      <div className="flex flex-col gap-4">
        <Heading level="h1">{t("title")}</Heading>

        <NoteSequenceCard
          groups={groups}
          presets={presets}
          seq={seq}
          labels={{
            solfege: t("solfege"),
            presets: t("presets"),
            backspace: t("backspace"),
            clear: t("clear"),
            noNotes: t("noNotes"),
          }}
          onAdd={addNote}
          onRemoveLast={removeLast}
          onClear={clearAll}
          onLoadPreset={loadPreset}
        />

        <Card padding="md">
          <Button
            variant={playing ? "destructive" : "default"}
            disabled={!playing && notes.length === 0}
            onClick={handleToggle}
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
          {notes.length > 0 ? (
            <div className="flex gap-1 overflow-x-auto py-2">
              {notes.map((note, i) => (
                <div key={`${note.solfege}-${i}`} className="flex shrink-0 flex-col items-center">
                  <TinWhistleFingering note={note} />
                  <span className="mt-1.5 text-xs font-medium">{note.name}</span>
                  <span className="text-xs text-muted-foreground">{note.solfege}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-muted-foreground">{t("noNotes")}</div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">{t("fingeringLegend")}</p>
        </Card>
      </div>
    </Container>
  );
}
