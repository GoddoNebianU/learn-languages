"use client";

import { Play, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { NoteSequenceCard } from "@/components/NoteSequenceCard";
import type { NoteGroup, NotePreset } from "@/components/NoteSequenceCard";
import { RecorderFingering } from "@/components/RecorderFingering";
import {
  KEY_NAMES,
  getNoteIndexForKey,
  getSolfegeForKey,
  getFrequencyForNoteIndex,
} from "@/lib/recorderData";
import { useNoteSequence } from "@/lib/useNoteSequence";
import { useSequencePlayer } from "@/lib/useSequencePlayer";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";
import { Text } from "@goddonebianu/design-system/text";

const MAJOR_SCALE = ["1", "2", "3", "4", "5", "6", "7"];
const NATURAL_MINOR = ["1", "2", "s2", "4", "5", "s5", "s6"];
const PENTATONIC = ["1", "2", "3", "5", "6"];

export default function RecorderPage() {
  const t = useTranslations("recorder");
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
    { label: t("majorScale"), notes: MAJOR_SCALE },
    { label: t("minorScale"), notes: NATURAL_MINOR },
    { label: t("pentatonic"), notes: PENTATONIC },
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
            disabled={!playing && noteIndexes.length === 0}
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
          {noteIndexes.length > 0 ? (
            <RecorderFingering noteIndexes={noteIndexes} keyIndex={keyIndex} />
          ) : (
            <div className="py-8 text-center text-sm text-muted-foreground">{t("noNotes")}</div>
          )}
        </Card>
      </div>
    </Container>
  );
}
