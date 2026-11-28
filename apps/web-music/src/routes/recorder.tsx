import { Play, Square } from "lucide-react";
import { useState } from "react";
import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";
import { Text } from "@goddonebianu/design-system/text";

import { NoteSequenceCard } from "@/components/note-sequence-card";
import type { NoteGroup, NotePreset } from "@/components/note-sequence-card";
import { RecorderFingering } from "@/components/recorder-fingering";
import {
  KEY_NAMES,
  getFrequencyForNoteIndex,
  getNoteIndexForKey,
  getSolfegeForKey,
} from "@/lib/recorder-data";
import { useNoteSequence } from "@/lib/use-note-sequence";
import { useSequencePlayer } from "@/lib/use-sequence-player";

import { rootRoute } from "@/routes/root";

const MAJOR_SCALE = ["1", "2", "3", "4", "5", "6", "7"];
const NATURAL_MINOR = ["1", "2", "s2", "4", "5", "s5", "s6"];
const PENTATONIC = ["1", "2", "3", "5", "6"];

export const recorderRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/recorder",
  component: RecorderPage,
});

function RecorderPage() {
  const { t } = useTranslation();
  const [keyIndex, setKeyIndex] = useState(0);
  const { seq, addNote, removeLast, clearAll, loadPreset } = useNoteSequence();
  const { playing, play, stop } = useSequencePlayer({
    getFrequency: (s) => {
      const idx = getNoteIndexForKey(keyIndex, s);
      return idx === null ? null : getFrequencyForNoteIndex(idx);
    },
  });

  const noteIndexes = seq
    .map((s) => getNoteIndexForKey(keyIndex, s))
    .filter((n): n is number => n !== null);

  const availableSolfege = getSolfegeForKey(keyIndex);

  const groups: NoteGroup[] = [
    { notes: availableSolfege.lower, compact: true },
    { notes: availableSolfege.base },
    { notes: availableSolfege.upper, compact: true },
  ];

  const presets: NotePreset[] = [
    { label: t("recorder.majorScale"), notes: MAJOR_SCALE },
    { label: t("recorder.minorScale"), notes: NATURAL_MINOR },
    { label: t("recorder.pentatonic"), notes: PENTATONIC },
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
        <Heading level="h1">{t("recorder.title")}</Heading>
        <Card padding="md">
          <div className="flex flex-col gap-3">
            <Text as="label" size="sm" weight="medium" tone="muted">
              {t("recorder.key")}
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
                    clearAll();
                  }}
                >
                  {name}
                </Button>
              ))}
            </div>
          </div>
        </Card>

        <NoteSequenceCard
          groups={groups}
          presets={presets}
          seq={seq}
          labels={{
            solfege: t("recorder.solfege"),
            presets: t("recorder.presets"),
            backspace: t("recorder.backspace"),
            clear: t("recorder.clear"),
            noNotes: t("recorder.noNotes"),
          }}
          onAdd={addNote}
          onRemoveLast={removeLast}
          onClear={clearAll}
          onLoadPreset={loadPreset}
        />

        <Card padding="md">
          <Button
            variant={playing ? "destructive" : "default"}
            disabled={!playing && noteIndexes.length === 0}
            onClick={handleToggle}
          >
            {playing ? (
              <>
                <Square className="h-4 w-4" />
                {t("recorder.stop")}
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                {t("recorder.play")}
              </>
            )}
          </Button>
        </Card>

        <Card padding="md">
          {noteIndexes.length > 0 ? (
            <RecorderFingering noteIndexes={noteIndexes} keyIndex={keyIndex} />
          ) : (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("recorder.noNotes")}
            </div>
          )}
        </Card>
      </div>
    </Container>
  );
}
