/**
 * Single-card review view: progress bars, toolbars, current card, navigation.
 *
 * Keyboard and dictation side-effects live here (single-card only); audio is
 * injected by the orchestrator so the word wall shares one player.
 */
import { useEffect } from "react";
import { useTranslation } from "@lernu/i18n/react";
import {
  BookOpen,
  ChevronLeft,
  Headphones,
  Infinity as InfinityIcon,
  LayoutGrid,
  Repeat,
  RotateCcw,
} from "lucide-react";

import { Button } from "@goddonebianu/design-system/button";
import { cn } from "@goddonebianu/design-system/cn";
import { Range } from "@goddonebianu/design-system/range";
import { Segmented } from "@goddonebianu/design-system/segmented";
import { HStack, VStack } from "@goddonebianu/design-system/stack";

import type { StudyMode } from "../hooks/use-memorize-cards";
import type { useMemorizeCards } from "../hooks/use-memorize-cards";
import { getBackSpeakText, getFrontText } from "../lib/card-text";
import { MemorizeCard } from "./memorize-card";

type MemorizeController = ReturnType<typeof useMemorizeCards>;

interface SingleCardViewProps {
  controller: MemorizeController;
  isAudioLoading: boolean;
  isLoggedIn: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
  onClearAudio: () => void;
  onRegenerateLastAudio: () => void;
}

export function SingleCardView({
  controller,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
  onClearAudio,
  onRegenerateLastAudio,
}: SingleCardViewProps) {
  const { t } = useTranslation();

  const {
    currentIndex,
    showAnswer,
    isReversed,
    isDictation,
    isCardMode,
    studyMode,
    groupSize,
    currentGroup,
    totalGroups,
    groupStart,
    groupEnd,
    setStudyMode,
    setIsReversed,
    setIsDictation,
    setIsCardMode,
    setGroupSize,
    goToGroup,
    setShowAnswer,
    setCurrentIndex,
    nextCard,
    prevCard,
    currentCard,
  } = controller;

  const handleShowAnswer = () => setShowAnswer(true);
  const handleNextCard = () => {
    nextCard();
    onClearAudio();
  };
  const handlePrevCard = () => {
    prevCard();
    onClearAudio();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (isLoggedIn && currentCard) {
        if (event.key === "f" || event.key === "F") {
          event.preventDefault();
          onPlayText(getFrontText(currentCard, isReversed));
          return;
        }
        if (event.key === "b" || event.key === "B") {
          event.preventDefault();
          onPlayText(getBackSpeakText(currentCard, isReversed));
          return;
        }
        if (event.key === "r" || event.key === "R") {
          event.preventDefault();
          onRegenerateLastAudio();
          return;
        }
      }

      if (!showAnswer && !isCardMode) {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          handleShowAnswer();
        }
      } else if (event.key === "ArrowRight" || event.key === " " || event.key === "Enter") {
        event.preventDefault();
        handleNextCard();
      } else if (event.key === "ArrowLeft" && !studyMode.startsWith("random")) {
        event.preventDefault();
        handlePrevCard();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    showAnswer,
    isCardMode,
    studyMode,
    isLoggedIn,
    currentCard,
    isReversed,
    onPlayText,
    onRegenerateLastAudio,
  ]);

  useEffect(() => {
    if (!isDictation || !currentCard) return;
    const text = isReversed
      ? currentCard.meanings
          .map((meaning) =>
            meaning.partOfSpeech
              ? `${meaning.partOfSpeech}: ${meaning.definition}`
              : meaning.definition
          )
          .join("; ")
      : currentCard.word;
    if (text) onPlayText(text);
  }, [currentIndex, isDictation]);

  const studyModeOptions: { value: StudyMode; label: string; icon: React.ReactNode }[] = [
    {
      value: "order-infinite",
      label: t("memorize.review.orderInfinite"),
      icon: <Repeat className="h-5 w-5" />,
    },
    {
      value: "random-infinite",
      label: t("memorize.review.randomInfinite"),
      icon: <InfinityIcon className="h-5 w-5" />,
    },
  ];

  return (
    <>
      {!(groupSize > 0 && totalGroups > 1) && (
        <Range
          value={currentIndex}
          min={groupStart}
          max={Math.max(groupStart, groupEnd - 1)}
          onChange={(value) => {
            setCurrentIndex(value);
            setShowAnswer(false);
            onClearAudio();
          }}
          className="mb-6 h-[18px]"
        />
      )}

      <div
        aria-hidden={!(groupSize > 0 && totalGroups > 1)}
        className={cn(
          "grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out",
          groupSize > 0 && totalGroups > 1
            ? "visible grid-rows-[1fr] opacity-100"
            : "invisible grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          <VStack gap={3} className="mb-6">
            <div className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-right text-sm whitespace-nowrap text-gray-500">
                {t("memorize.review.groupProgress", {
                  current: currentGroup + 1,
                  total: totalGroups,
                })}
              </span>
              <Range
                value={currentGroup}
                min={0}
                max={Math.max(0, totalGroups - 1)}
                onChange={(value) => {
                  goToGroup(value);
                  onClearAudio();
                }}
                className="h-[18px] flex-1"
              />
            </div>
            <div className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-right text-sm whitespace-nowrap text-gray-500">
                {t("memorize.review.progress", {
                  current: currentIndex - groupStart + 1,
                  total: groupEnd - groupStart,
                })}
              </span>
              <Range
                value={currentIndex}
                min={groupStart}
                max={Math.max(groupStart, groupEnd - 1)}
                onChange={(value) => {
                  setCurrentIndex(value);
                  setShowAnswer(false);
                  onClearAudio();
                }}
                className="h-[18px] flex-1"
              />
            </div>
          </VStack>
        </div>
      </div>

      <div className="mb-3 flex justify-center">
        <Segmented size="lg" options={studyModeOptions} value={studyMode} onChange={setStudyMode} />
      </div>

      <HStack justify="center" gap={3} className="mb-6 flex-wrap">
        <Button
          variant="secondary"
          onClick={() => {
            setIsReversed(!isReversed);
            setShowAnswer(false);
          }}
          selected={isReversed}
          leftIcon={<RotateCcw className="h-5 w-5" />}
          size="lg"
        >
          {t("memorize.review.reverse")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => setIsDictation(!isDictation)}
          selected={isDictation}
          leftIcon={<Headphones className="h-5 w-5" />}
          size="lg"
        >
          {t("memorize.review.dictation")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setIsCardMode(!isCardMode);
            setShowAnswer(false);
          }}
          selected={isCardMode}
          leftIcon={<BookOpen className="h-5 w-5" />}
          size="lg"
        >
          {t("memorize.review.cardMode")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => setGroupSize(groupSize > 0 ? 0 : 10)}
          selected={groupSize > 0}
          leftIcon={<LayoutGrid className="h-5 w-5" />}
          size="lg"
        >
          {t("memorize.review.group")}
        </Button>
        {groupSize > 0 &&
          ([10, 20, 50] as const).map((size) => (
            <Button
              key={size}
              variant="secondary"
              onClick={() => setGroupSize(size)}
              selected={groupSize === size}
              size="lg"
            >
              {size}
            </Button>
          ))}
      </HStack>

      <HStack justify="center" gap={3} className="mb-6">
        {!showAnswer && !isCardMode ? (
          <Button
            variant="default"
            size="lg"
            pill
            className="min-w-[10rem]"
            onClick={handleShowAnswer}
          >
            {t("memorize.review.showAnswer")}
            <span className="ml-2 text-xs opacity-60">{t("memorize.review.spaceHint")}</span>
          </Button>
        ) : (
          <>
            {!studyMode.startsWith("random") && (
              <Button
                variant="secondary"
                size="lg"
                onClick={handlePrevCard}
                aria-label={t("memorize.review.previousCard")}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
            )}
            <Button
              variant="default"
              size="lg"
              pill
              className="min-w-[10rem]"
              onClick={handleNextCard}
            >
              {t("memorize.review.nextCard")}
              <span className="ml-2 text-xs opacity-60">{t("memorize.review.spaceHint")}</span>
            </Button>
          </>
        )}
      </HStack>

      {currentCard && (
        <MemorizeCard
          card={currentCard}
          showAnswer={showAnswer}
          isReversed={isReversed}
          isDictation={isDictation}
          isCardMode={isCardMode}
          isAudioLoading={isAudioLoading}
          isLoggedIn={isLoggedIn}
          onPlayText={onPlayText}
        />
      )}
    </>
  );
}
