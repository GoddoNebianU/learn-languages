import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { ChevronLeft, ChevronRight, LayoutGrid, X } from "lucide-react";

import { formatIpaDisplay } from "@/lib/ipa";
import type { Letter, SupportedAlphabet } from "@/pages/alphabet/letters";

interface AlphabetCardProps {
  alphabet: Letter[];
  alphabetType: SupportedAlphabet;
  onBack: () => void;
}

const MIN_SWIPE_DISTANCE = 50;

function stepIndex(current: number, delta: number, length: number, random: boolean): number {
  if (random) return Math.floor(Math.random() * length);
  return (current + delta + length) % length;
}

export function AlphabetCard({ alphabet, alphabetType, onBack }: AlphabetCardProps) {
  const { t } = useTranslation();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showIPA, setShowIPA] = useState(true);
  const [showLetter, setShowLetter] = useState(true);
  const [showRoman, setShowRoman] = useState(false);
  const [isRandomMode, setIsRandomMode] = useState(false);
  const [viewMode, setViewMode] = useState<"flashcard" | "table">("flashcard");
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const isRTL = alphabetType === "uyghur";
  const hasRomanization = alphabetType === "japanese";
  const length = alphabet.length;
  const currentLetter = alphabet[currentIndex];

  const goToNext = () => setCurrentIndex((prev) => stepIndex(prev, 1, length, isRandomMode));
  const goToPrevious = () => setCurrentIndex((prev) => stepIndex(prev, -1, length, isRandomMode));
  const goToRandom = () => setCurrentIndex(Math.floor(Math.random() * length));

  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        setCurrentIndex((prev) => stepIndex(prev, -1, length, isRandomMode));
      } else if (event.key === "ArrowRight") {
        setCurrentIndex((prev) => stepIndex(prev, 1, length, isRandomMode));
      } else if (event.key === " ") {
        event.preventDefault();
        setCurrentIndex(Math.floor(Math.random() * length));
      } else if (event.key === "Escape") {
        onBack();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [length, isRandomMode, onBack]);

  const onTouchStart = (event: React.TouchEvent) => {
    setTouchEnd(null);
    const touch = event.targetTouches[0];
    setTouchStart(touch ? touch.clientX : null);
  };

  const onTouchMove = (event: React.TouchEvent) => {
    const touch = event.targetTouches[0];
    setTouchEnd(touch ? touch.clientX : null);
  };

  const onTouchEnd = () => {
    if (touchStart === null || touchEnd === null) return;
    const distance = touchStart - touchEnd;
    if (distance > MIN_SWIPE_DISTANCE) goToNext();
    if (distance < -MIN_SWIPE_DISTANCE) goToPrevious();
  };

  return (
    <div className="relative">
      <div className="mb-4 flex justify-end">
        <IconButton
          shape="round"
          className="bg-white shadow-md"
          onClick={onBack}
          aria-label={t("alphabet.close")}
        >
          <X size={20} />
        </IconButton>
      </div>

      <Card padding="xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-gray-500">
            {currentIndex + 1} / {alphabet.length}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              selected={viewMode === "table"}
              onClick={() => setViewMode(viewMode === "table" ? "flashcard" : "table")}
              className="rounded-full px-3 py-1 text-sm"
              pill
              aria-label={t("alphabet.viewMode")}
            >
              <LayoutGrid size={14} />
            </Button>
            <Button
              variant="secondary"
              selected={showLetter}
              onClick={() => setShowLetter(!showLetter)}
              className="rounded-full px-3 py-1 text-sm transition-colors"
              pill
            >
              {t("alphabet.letter")}
            </Button>
            <Button
              variant="secondary"
              selected={showIPA}
              onClick={() => setShowIPA(!showIPA)}
              className="rounded-full px-3 py-1 text-sm transition-colors"
              pill
            >
              IPA
            </Button>
            {hasRomanization && (
              <Button
                variant="secondary"
                selected={showRoman}
                onClick={() => setShowRoman(!showRoman)}
                className="rounded-full px-3 py-1 text-sm transition-colors"
                pill
              >
                {t("alphabet.roman")}
              </Button>
            )}
            <Button
              variant="secondary"
              selected={isRandomMode}
              onClick={() => setIsRandomMode(!isRandomMode)}
              className="rounded-full px-3 py-1 text-sm transition-colors"
              pill
            >
              {t("alphabet.random")}
            </Button>
          </div>
        </div>

        {viewMode === "table" ? (
          <div
            dir={isRTL ? "rtl" : "ltr"}
            className="mb-8 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8"
          >
            {alphabet.map((letter, i) => (
              <div
                key={i}
                className="rounded-lg border border-gray-200 p-3 text-center transition-all hover:border-primary-300 hover:shadow-sm"
              >
                <div className="text-3xl font-bold text-gray-800 md:text-4xl">{letter.letter}</div>
                {showIPA && (
                  <>
                    <div className="mt-1 text-sm text-gray-500">
                      {formatIpaDisplay(letter.letter_sound_ipa)}
                    </div>
                    {letter.letter_name_ipa && (
                      <div className="text-xs text-gray-400">
                        {formatIpaDisplay(letter.letter_name_ipa)}
                      </div>
                    )}
                  </>
                )}
                {showRoman && hasRomanization && letter.roman_letter && (
                  <div className="text-sm text-gray-400">{letter.roman_letter}</div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="mb-8 text-center">
            {showLetter && currentLetter ? (
              <div className="mb-4 text-6xl font-bold text-gray-800 md:text-8xl">
                {currentLetter.letter}
              </div>
            ) : (
              <div className="mb-4 flex h-20 items-center justify-center text-6xl font-bold text-gray-300 md:h-24 md:text-8xl">
                <span className="text-2xl text-gray-400 md:text-3xl">?</span>
              </div>
            )}

            {showIPA && currentLetter && (
              <div className="mb-2 text-2xl text-gray-600 md:text-3xl">
                {formatIpaDisplay(currentLetter.letter_sound_ipa)}
              </div>
            )}

            {showRoman && hasRomanization && currentLetter?.roman_letter && (
              <div className="text-lg text-gray-500 md:text-xl">{currentLetter.roman_letter}</div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between">
          <IconButton
            className="rounded-full"
            onClick={goToPrevious}
            aria-label={t("alphabet.previousLetter")}
          >
            <ChevronLeft size={20} />
          </IconButton>

          <div className="flex items-center gap-2">
            {isRandomMode && (
              <Button
                variant="default"
                onClick={goToRandom}
                className="rounded-full px-4 py-2 text-sm"
              >
                {t("alphabet.randomNext")}
              </Button>
            )}
          </div>

          <IconButton
            className="rounded-full"
            onClick={goToNext}
            aria-label={t("alphabet.nextLetter")}
          >
            <ChevronRight size={20} />
          </IconButton>
        </div>
      </Card>

      <div className="mt-6 text-center text-sm text-white">
        <p>{isRandomMode ? t("alphabet.keyboardHint") : t("alphabet.swipeHint")}</p>
      </div>

      <div
        className="pointer-events-none absolute inset-0"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      />
    </div>
  );
}
