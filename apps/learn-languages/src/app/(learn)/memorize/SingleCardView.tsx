"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import {
  RotateCcw,
  Headphones,
  ChevronLeft,
  ChevronRight,
  Repeat,
  Infinity,
  BookOpen,
  LayoutGrid,
} from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { HStack, VStack } from "@goddonebianu/design-system/stack";
import { Range } from "@goddonebianu/design-system/range";
import type { StudyMode } from "./useMemorizeCards";
import type { useMemorizeCards } from "./useMemorizeCards";
import { MemorizeCard } from "./MemorizeCard";

type MemorizeController = ReturnType<typeof useMemorizeCards>;

interface SingleCardViewProps {
  controller: MemorizeController;
  isAudioLoading: boolean;
  isLoggedIn: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
  onClearAudio: () => void;
}

/**
 * 单卡复习视图：进度条、工具栏、当前卡片、翻页导航。
 *
 * 从 Memorize 编排层平移而来，保持原有行为；键盘与听写副作用为单卡专属，
 * 一并落在此处。audio / 翻页清音由编排层注入，与词墙视图共享同一播放器。
 */
export function SingleCardView({
  controller,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
  onClearAudio,
}: SingleCardViewProps) {
  const t = useTranslations("memorize.review");

  const {
    cards,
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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (!showAnswer && !isCardMode) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          handleShowAnswer();
        }
      } else {
        if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") {
          e.preventDefault();
          handleNextCard();
        } else if (e.key === "ArrowLeft" && !studyMode.startsWith("random")) {
          e.preventDefault();
          handlePrevCard();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAnswer, isCardMode, studyMode, handleShowAnswer, handleNextCard, handlePrevCard]);

  useEffect(() => {
    if (!isDictation || !currentCard) return;
    const text = isReversed
      ? currentCard.meanings
          .map((m) => (m.partOfSpeech ? `${m.partOfSpeech}: ${m.definition}` : m.definition))
          .join("; ")
      : currentCard.word;
    if (text) onPlayText(text);
  }, [currentIndex, isDictation]);

  const studyModeOptions: { value: StudyMode; label: string; icon: React.ReactNode }[] = [
    { value: "order-infinite", label: t("orderInfinite"), icon: <Repeat className="h-4 w-4" /> },
    {
      value: "random-infinite",
      label: t("randomInfinite"),
      icon: <Infinity className="h-4 w-4" />,
    },
  ];

  return (
    <>
      {!studyMode.startsWith("random") &&
        (groupSize > 0 && totalGroups > 1 ? (
          <VStack gap={2} className="mb-4">
            <div>
              <span className="mb-1 block text-center text-xs text-gray-500">
                {t("groupProgress", { current: currentGroup + 1, total: totalGroups })}
              </span>
              <Range
                value={currentGroup}
                min={0}
                max={totalGroups - 1}
                onChange={(value) => {
                  goToGroup(value);
                  onClearAudio();
                }}
              />
            </div>
            <div>
              <span className="mb-1 block text-center text-xs text-gray-500">
                {t("progress", {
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
              />
            </div>
          </VStack>
        ) : (
          <Range
            value={currentIndex}
            min={groupStart}
            max={Math.max(groupStart, groupEnd - 1)}
            onChange={(value) => {
              setCurrentIndex(value);
              setShowAnswer(false);
              onClearAudio();
            }}
            className="mb-4"
          />
        ))}

      <HStack justify="center" gap={2} className="mb-4 flex-wrap">
        {studyModeOptions.map((option) => (
          <Button
            variant="secondary"
            key={option.value}
            onClick={() => setStudyMode(option.value)}
            selected={studyMode === option.value}
            leftIcon={option.icon}
            size="sm"
          >
            {option.label}
          </Button>
        ))}
        <Button
          variant="secondary"
          onClick={() => {
            setIsReversed(!isReversed);
            setShowAnswer(false);
          }}
          selected={isReversed}
          leftIcon={<RotateCcw className="h-4 w-4" />}
          size="sm"
        >
          {t("reverse")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setIsDictation(!isDictation);
          }}
          selected={isDictation}
          leftIcon={<Headphones className="h-4 w-4" />}
          size="sm"
        >
          {t("dictation")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setIsCardMode(!isCardMode);
            setShowAnswer(false);
          }}
          selected={isCardMode}
          leftIcon={<BookOpen className="h-4 w-4" />}
          size="sm"
        >
          {t("cardMode")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => setGroupSize(groupSize > 0 ? 0 : 10)}
          selected={groupSize > 0}
          leftIcon={<LayoutGrid className="h-4 w-4" />}
          size="sm"
        >
          {t("group")}
        </Button>
        {groupSize > 0 &&
          ([10, 20, 50] as const).map((size) => (
            <Button
              key={size}
              variant="secondary"
              onClick={() => setGroupSize(size)}
              selected={groupSize === size}
              size="sm"
            >
              {size}
            </Button>
          ))}
      </HStack>

      <MemorizeCard
        card={currentCard!}
        showAnswer={showAnswer}
        isReversed={isReversed}
        isDictation={isDictation}
        isCardMode={isCardMode}
        isAudioLoading={isAudioLoading}
        isLoggedIn={isLoggedIn}
        onPlayText={onPlayText}
      />

      <HStack justify="center">
        {!showAnswer && !isCardMode ? (
          <Button
            variant="secondary"
            onClick={handleShowAnswer}
            className="rounded-full px-8 text-lg"
          >
            {t("showAnswer")}
            <span className="ml-2 text-xs opacity-60">Space</span>
          </Button>
        ) : (
          <HStack gap={4}>
            {!studyMode.startsWith("random") && (
              <Button variant="secondary" onClick={handlePrevCard}>
                <ChevronLeft className="h-5 w-5" />
              </Button>
            )}
            <span className="text-sm text-gray-500">
              {t("nextCard")}
              <span className="ml-2 text-xs opacity-60">Space</span>
            </span>
            <Button variant="secondary" onClick={handleNextCard}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </HStack>
        )}
      </HStack>
    </>
  );
}
