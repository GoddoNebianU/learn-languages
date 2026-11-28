import { Check, Play, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";

import AccuracyForm from "@/components/accuracy-form";
import { playRandomKey } from "@/lib/audio";
import { ACCURACY_EMA_ALPHA, REVEAL_DELAY_MS } from "@/lib/config";
import { emaStep } from "@/lib/math";
import type { PianoKey } from "@/lib/piano";
import { delay } from "@/lib/utils";

import { rootRoute } from "@/routes/root";

const CDEFGAB = "CDEFGAB";

export const pitchPracticeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/pitch-practice",
  component: PitchPracticePage,
});

function PitchPracticePage() {
  const { t } = useTranslation();
  const ctxRef = useRef<null | AudioContext>(null);
  const [accuracy, setAccuracy] = useState(
    Array.from({ length: 7 }).fill(-1) as number[],
  );
  const [lastPitch, setLastPitch] = useState("");
  const [lastKey, setLastKey] = useState<null | PianoKey>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);

  useEffect(() => {
    ctxRef.current = new AudioContext();
    return () => {
      ctxRef.current?.close();
      ctxRef.current = null;
    };
  }, [ctxRef]);

  const startRound = async () => {
    if (!ctxRef.current) return;
    if (playingRef.current) return;

    playingRef.current = true;
    setPlaying(true);
    setShowAnswer(false);

    await playRandomKey(ctxRef.current, (key) => {
      setLastPitch(
        key.scientificName +
          " " +
          {
            C: t("pitchPractice.noteNames.C"),
            D: t("pitchPractice.noteNames.D"),
            E: t("pitchPractice.noteNames.E"),
            F: t("pitchPractice.noteNames.F"),
            G: t("pitchPractice.noteNames.G"),
            A: t("pitchPractice.noteNames.A"),
            B: t("pitchPractice.noteNames.B"),
          }[key.noteName],
      );
      setLastKey(key);
    });

    await delay(REVEAL_DELAY_MS);
    setShowAnswer(true);
    setPlaying(false);
    playingRef.current = false;
  };

  const stopRound = () => {
    playingRef.current = false;
    setPlaying(false);
  };

  const answerAndNext = async (bingo: boolean) => {
    if (!lastKey) return;
    if (playingRef.current) return;

    const index = CDEFGAB.indexOf(lastKey.noteName);

    if (accuracy[index] === -1) {
      setAccuracy((acc) =>
        acc.map((ac, i) => (i === index ? (bingo ? 100 : 0) : ac)),
      );
    } else {
      setAccuracy((acc) =>
        acc.map((ac, i) =>
          i === index ? emaStep(ac, bingo ? 100 : 0, ACCURACY_EMA_ALPHA) : ac,
        ),
      );
    }

    void startRound();
  };

  const hasNote = lastPitch.length > 0;

  return (
    <Container size="2xl" padding="sm" className="py-6">
      <Card padding="lg" className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <Heading level="h1">{t("pitchPractice.title")}</Heading>
          <p className="text-sm text-muted-foreground">
            {t("pitchPractice.desc")}
          </p>
        </div>

        <div className="flex h-8 w-full items-center justify-center gap-3 text-sm">
          {hasNote && !playing ? (
            <>
              <span className="text-muted-foreground">
                {t("pitchPractice.current")}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowAnswer((b) => !b)}
              >
                {showAnswer && lastKey !== null
                  ? lastKey.scientificName
                  : t("pitchPractice.clickToReveal")}
              </Button>
            </>
          ) : (
            <span className="text-muted-foreground">
              {playing
                ? t("pitchPractice.listening")
                : t("pitchPractice.clickToStart")}
            </span>
          )}
        </div>

        <AccuracyForm accuracy={accuracy} />

        <div className="flex flex-col gap-3">
          <Button
            size="lg"
            fullWidth
            variant={playing ? "secondary" : "default"}
            onClick={playing ? stopRound : startRound}
          >
            {playing ? (
              <>
                <Volume2 className="h-5 w-5 animate-pulse" />
                <span>{t("pitchPractice.playing")}</span>
              </>
            ) : hasNote ? (
              <>
                <Play className="h-5 w-5" />
                <span>{t("pitchPractice.nextQuestion")}</span>
              </>
            ) : (
              <>
                <Play className="h-5 w-5" />
                <span>{t("common.start")}</span>
              </>
            )}
          </Button>

          <div className="flex w-full gap-3">
            <Button
              variant="default"
              fullWidth
              disabled={!hasNote || playing}
              onClick={() => answerAndNext(true)}
            >
              <Check className="h-4 w-4" />
              <span>{t("pitchPractice.gotIt")}</span>
            </Button>
            <Button
              variant="outline"
              fullWidth
              disabled={!hasNote || playing}
              onClick={() => answerAndNext(false)}
            >
              <X className="h-4 w-4" />
              <span>{t("pitchPractice.missedIt")}</span>
            </Button>
          </div>
        </div>
      </Card>
    </Container>
  );
}
