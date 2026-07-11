import { useState, useEffect, useCallback, useMemo } from "react";
import { useBatchedCards } from "@/hooks/useBatchedCards";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";

export type StudyMode = "order-infinite" | "random-infinite";

export function useMemorizeCards(deckId?: number, initialCards?: ActionOutputCard[]) {
  const {
    cards: loadedCards,
    total: batchedTotal,
    loaded: batchedLoaded,
    isLoading: batchedIsLoading,
    error: batchedError,
  } = useBatchedCards(deckId ?? null);
  const [originalCards, setOriginalCards] = useState<ActionOutputCard[]>(initialCards ?? []);
  const [cards, setCards] = useState<ActionOutputCard[]>(initialCards ?? []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [isReversed, setIsReversed] = useState(false);
  const [isDictation, setIsDictation] = useState(false);
  const [isCardMode, setIsCardMode] = useState(false);
  const [studyMode, setStudyMode] = useState<StudyMode>("order-infinite");
  const [groupSize, setGroupSizeState] = useState(0);
  const [currentGroup, setCurrentGroup] = useState(0);

  const total = initialCards ? initialCards.length : batchedTotal;
  const loaded = initialCards ? initialCards.length : batchedLoaded;
  const isLoading = initialCards ? false : batchedIsLoading;
  const error = initialCards ? null : batchedError;
  const progress = total > 0 ? Math.round((loaded / total) * 100) : 0;

  const shuffleCards = useCallback((cardArray: ActionOutputCard[]): ActionOutputCard[] => {
    const shuffled = [...cardArray];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }, []);

  useEffect(() => {
    if (initialCards) return;
    if (!batchedIsLoading) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setOriginalCards(loadedCards);
      setCards(loadedCards);
      setCurrentIndex(0);
      setShowAnswer(false);
      setIsReversed(false);
      setIsDictation(false);
      setIsCardMode(false);
      setCurrentGroup(0);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [batchedIsLoading, loadedCards, initialCards]);

  const totalGroups = groupSize > 0 ? Math.ceil(cards.length / groupSize) : 1;
  const groupStart = groupSize > 0 ? currentGroup * groupSize : 0;
  const groupEnd = groupSize > 0 ? Math.min(groupStart + groupSize, cards.length) : cards.length;

  const findNextIndex = useCallback(
    (from: number, direction: 1 | -1): number => {
      const start = groupSize > 0 ? groupStart : 0;
      const end = groupSize > 0 ? groupEnd : cards.length;
      const range = end - start;

      if (studyMode.startsWith("random")) {
        if (range <= 1) return from;
        let next;
        do {
          next = start + Math.floor(Math.random() * range);
        } while (next === from);
        return next;
      }

      const relIdx = from - start;
      return start + (((relIdx + direction) % range) + range) % range;
    },
    [studyMode, cards.length, groupSize, groupStart, groupEnd]
  );

  const setGroupSize = useCallback((size: number) => {
    setGroupSizeState(size);
    setCurrentGroup(0);
    setCurrentIndex(0);
    setShowAnswer(false);
  }, []);

  const goToGroup = useCallback(
    (group: number) => {
      if (group < 0 || group >= totalGroups) return;
      setCurrentGroup(group);
      setCurrentIndex(group * groupSize);
      setShowAnswer(false);
    },
    [totalGroups, groupSize]
  );

  const nextGroup = useCallback(() => goToGroup(currentGroup + 1), [currentGroup, goToGroup]);
  const prevGroup = useCallback(() => goToGroup(currentGroup - 1), [currentGroup, goToGroup]);

  const nextCard = useCallback(() => {
    setCurrentIndex(findNextIndex(currentIndex, 1));
    setShowAnswer(false);
  }, [currentIndex, findNextIndex]);

  const prevCard = useCallback(() => {
    setCurrentIndex(findNextIndex(currentIndex, -1));
    setShowAnswer(false);
  }, [currentIndex, findNextIndex]);

  const currentCard = useMemo(() => cards[currentIndex] ?? null, [cards, currentIndex]);

  return {
    cards,
    originalCards,
    currentIndex,
    showAnswer,
    isLoading,
    error,
    total,
    loaded,
    progress,
    studyMode,
    isReversed,
    isDictation,
    isCardMode,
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
    nextGroup,
    prevGroup,
    goToGroup,
    setShowAnswer,
    setCurrentIndex,
    nextCard,
    prevCard,
    shuffleCards,
    currentCard,
  };
}
