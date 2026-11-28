import { Play, Square } from "lucide-react";
import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";

import { NoteSequenceCard } from "@/components/note-sequence-card";
import type { NoteGroup, NotePreset } from "@/components/note-sequence-card";
import { TinWhistleFingering } from "@/components/tin-whistle-fingering";
import {
  getFrequencyForMidi,
  getNoteBySolfege,
  getSolfegeInOctave,
} from "@/lib/tin-whistle-data";
import type { TinWhistleNote } from "@/lib/tin-whistle-data";
import { useNoteSequence } from "@/lib/use-note-sequence";
import { useSequencePlayer } from "@/lib/use-sequence-player";

import { rootRoute } from "@/routes/root";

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

export const tinWhistleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tin-whistle",
  component: TinWhistlePage,
});

function TinWhistlePage() {
  const { t } = useTranslation();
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
    { label: t("tinWhistle.firstOctave"), notes: getSolfegeInOctave(1) },
    {
      label: t("tinWhistle.secondOctave"),
      notes: getSolfegeInOctave(2),
      compact: true,
    },
    {
      label: t("tinWhistle.thirdOctave"),
      notes: getSolfegeInOctave(3),
      compact: true,
    },
  ];

  const presets: NotePreset[] = [
    { label: t("tinWhistle.dMajor"), notes: D_MAJOR_SCALE },
    { label: t("tinWhistle.gMajor"), notes: G_MAJOR_SCALE },
    { label: t("tinWhistle.pentatonic"), notes: PENTATONIC },
    { label: t("tinWhistle.twoOctaveScale"), notes: TWO_OCTAVE_SCALE },
  ];

  const handleToggle = () => {
    if (playing) {
      stop();
    } else {
      void play(seq);
    }
  };

  return (
    <Container size="2xl" padding="sm" className="py-6">
      <div className="flex flex-col gap-4">
        <Heading level="h1">{t("tinWhistle.title")}</Heading>

        <NoteSequenceCard
          groups={groups}
          presets={presets}
          seq={seq}
          labels={{
            solfege: t("tinWhistle.solfege"),
            presets: t("tinWhistle.presets"),
            backspace: t("tinWhistle.backspace"),
            clear: t("tinWhistle.clear"),
            noNotes: t("tinWhistle.noNotes"),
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
                {t("tinWhistle.stop")}
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                {t("tinWhistle.play")}
              </>
            )}
          </Button>
        </Card>

        <Card padding="md">
          {notes.length > 0 ? (
            <div className="flex gap-1 overflow-x-auto py-2">
              {notes.map((note, i) => (
                <div
                  key={`${note.solfege}-${i}`}
                  className="flex shrink-0 flex-col items-center"
                >
                  <TinWhistleFingering note={note} />
                  <span className="mt-1.5 text-xs font-medium">
                    {note.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {note.solfege}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("tinWhistle.noNotes")}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            {t("tinWhistle.fingeringLegend")}
          </p>
        </Card>
      </div>
    </Container>
  );
}
