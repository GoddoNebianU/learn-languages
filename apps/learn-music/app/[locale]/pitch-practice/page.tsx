"use client";

import { Play, Check, X, ArrowLeft, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { emaStep } from "@/lib/math";
import { playRandomKey } from "@/lib/audio";
import { delay } from "@/lib/utils";
import { ACCURACY_EMA_ALPHA, REVEAL_DELAY_MS } from "@/lib/config";
import AccuracyForm from "@/components/AccuracyForm";
import type { PianoKey } from "@/lib/piano";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";

const CDEFGAB = "CDEFGAB";

export default function PitchPracticePage() {
  const t = useTranslations("pitchPractice");
  const tCommon = useTranslations("common");
  const ctxRef = useRef<null | AudioContext>(null);
  const [accuracy, setAccuracy] = useState(Array.from({ length: 7 }).fill(-1) as number[]);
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
            C: t("noteNames.C"),
            D: t("noteNames.D"),
            E: t("noteNames.E"),
            F: t("noteNames.F"),
            G: t("noteNames.G"),
            A: t("noteNames.A"),
            B: t("noteNames.B"),
          }[key.noteName]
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
      setAccuracy((acc) => acc.map((ac, i) => (i === index ? (bingo ? 100 : 0) : ac)));
    } else {
      setAccuracy((acc) =>
        acc.map((ac, i) => (i === index ? emaStep(ac, bingo ? 100 : 0, ACCURACY_EMA_ALPHA) : ac))
      );
    }

    startRound();
  };

  const hasNote = lastPitch.length > 0;

  return (
    <div className="bg-background-secondary min-h-screen">
      <header className="border-b border-border bg-card shadow-sm">
        <Container size="2xl" padding="sm" className="flex h-14 items-center justify-between">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              {tCommon("back")}
            </Link>
          </Button>
          <LanguageSwitcher />
        </Container>
      </header>

      <Container size="2xl" padding="sm" className="py-6">
        <Card padding="lg" className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <Heading level="h1">{t("title")}</Heading>
            <p className="text-sm text-muted-foreground">{t("desc")}</p>
          </div>

          <div className="flex h-8 w-full items-center justify-center gap-3 text-sm">
            {hasNote && !playing ? (
              <>
                <span className="text-muted-foreground">{t("current")}</span>
                <Button variant="secondary" size="sm" onClick={() => setShowAnswer((b) => !b)}>
                  {showAnswer && lastKey !== null ? lastKey.scientificName : t("clickToReveal")}
                </Button>
              </>
            ) : (
              <span className="text-muted-foreground">
                {playing ? t("listening") : t("clickToStart")}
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
                  <span>{t("playing")}</span>
                </>
              ) : hasNote ? (
                <>
                  <Play className="h-5 w-5" />
                  <span>{t("nextQuestion")}</span>
                </>
              ) : (
                <>
                  <Play className="h-5 w-5" />
                  <span>{tCommon("start")}</span>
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
                <span>{t("gotIt")}</span>
              </Button>
              <Button
                variant="outline"
                fullWidth
                disabled={!hasNote || playing}
                onClick={() => answerAndNext(false)}
              >
                <X className="h-4 w-4" />
                <span>{t("missedIt")}</span>
              </Button>
            </div>
          </div>
        </Card>
      </Container>
    </div>
  );
}
