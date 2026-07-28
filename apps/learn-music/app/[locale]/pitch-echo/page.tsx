"use client";

import MyCanvas from "@/components/MyCanvas";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useMicPitch } from "@/lib/useMicPitch";
import { aCanvasDraw, mCanvasDraw } from "@/lib/canvas";
import { useAudioFilePitch } from "@/lib/useAudioFilePitch";
import Piano from "@/components/Piano";
import {
  BLACK_KEY_COUNT,
  DEFAULT_SONG_URL,
  ENABLE_AUDIO,
  LANDSCAPE_BREAKPOINT_PX,
  RENDER_FPS,
  START_Y_M,
  WHITE_KEY_COUNT,
} from "@/lib/config";
import { useGlobalStore } from "@/globalStore";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";
import { Range } from "@goddonebianu/design-system/range";

export default function PitchEchoPage() {
  const t = useTranslations("pitchEcho");
  const tCommon = useTranslations("common");
  const mCanvasRef = useRef<HTMLCanvasElement>(null);
  const aCanvasRef = useRef<HTMLCanvasElement>(null);

  const { dbThreshold, setDbThreshold } = useGlobalStore();

  const [playBeginTime, setPlayBeginTime] = useState<null | number>(null);
  const [mWhiteKeysPressed, setMWhiteKeysPressed] = useState(() =>
    Array.from({ length: WHITE_KEY_COUNT }, () => false)
  );
  const [mBlackKeysPressed, setMBlackKeysPressed] = useState(() =>
    Array.from({ length: BLACK_KEY_COUNT }, () => false)
  );
  const [running, setRunning] = useState(false);
  const [isFirstInterval, setIsFirstInterval] = useState(true);
  const {
    pitchResult: mPitch,
    mInit,
    mCleanup,
  } = useMicPitch({
    onError: () => toast.error(tCommon("micError")),
  });
  const mPitchRef = useRef(mPitch);
  useEffect(() => {
    mPitchRef.current = mPitch;
  });
  const { pitchList, aInit } = useAudioFilePitch(DEFAULT_SONG_URL, {
    onError: () => toast.error(tCommon("micError")),
  });

  const mBlockQueue = useRef<
    Array<{ type: "white" | "black"; index: number; y: number; len: number }>
  >([]);
  const aBlockQueue = useRef<
    Array<{ type: "white" | "black"; index: number; y: number; len: number }>
  >([]);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    timer.current = window.setInterval(() => {
      if (ENABLE_AUDIO) {
        if (!pitchList.length) return;
        if (isFirstInterval) {
          const audio = new Audio(DEFAULT_SONG_URL);
          audio.play();
          setPlayBeginTime(Date.now());
          setIsFirstInterval(false);
        }
        aCanvasDraw({
          canvasRef: aCanvasRef,
          blockQueue: aBlockQueue,
          playBeginTime: playBeginTime,
          pitchList: pitchList,
        });
      }
      mCanvasDraw({
        pitch: mPitchRef.current.pitch,
        canvasRef: mCanvasRef,
        setWhiteKeysPressed: setMWhiteKeysPressed,
        setBlackKeysPressed: setMBlackKeysPressed,
        blockQueue: mBlockQueue,
      });
    }, 1000 / RENDER_FPS);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [isFirstInterval, pitchList, playBeginTime]);

  useEffect(() => {
    return () => {
      mCleanup();
    };
  }, [mCleanup]);

  useEffect(() => {
    const check = () => {
      if (window.innerWidth < LANDSCAPE_BREAKPOINT_PX && window.innerWidth < window.innerHeight) {
        toast(t("landscapeHint"), { duration: 5000, id: "landscape-hint" });
      }
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [t]);

  return (
    <div className="min-h-screen bg-background-secondary">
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

          {!running && (
            <Button
              size="lg"
              fullWidth
              onClick={() => {
                mInit();
                if (ENABLE_AUDIO) aInit();
                setRunning(true);
              }}
            >
              {tCommon("start")}
            </Button>
          )}

          <div className="flex w-full items-center gap-3 text-sm">
            <span className="shrink-0 text-muted-foreground">
              {t("dbThreshold", { value: dbThreshold })}
            </span>
            <Range
              min={1}
              max={100}
              value={-dbThreshold}
              onChange={(v) => setDbThreshold(-v)}
              className="flex-1"
            />
          </div>

          <Piano whiteKeysPressed={mWhiteKeysPressed} blackKeysPressed={mBlackKeysPressed} />
          <div className="relative w-full">
            {ENABLE_AUDIO && <MyCanvas canvasRef={aCanvasRef} transparent={false} />}

            <MyCanvas canvasRef={mCanvasRef} transparent={true} />
            <div
              style={{ marginTop: START_Y_M + "px" }}
              className="h-1 w-full bg-foreground/50"
            ></div>
          </div>
        </Card>
      </Container>
    </div>
  );
}
