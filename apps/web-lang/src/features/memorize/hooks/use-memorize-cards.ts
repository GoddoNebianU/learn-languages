/**
 * Memorize queue state.
 *
 * Owns the card list, current index, study mode (sequential / random), group
 * slicing, reverse / dictation / card-mode flags and group shuffling. Cards
 * come either from the batched deck loader or from course vocabulary
 * (`initialCards`).
 */
import { useEffect, useState } from "react";

import type { Card } from "@/features/cards/types";
import { useBatchedCards } from "@/features/cards/hooks/use-batched-cards";

export type StudyMode = "order-infinite" | "random-infinite";

export function useMemorizeCards(deckId?: number, initialCards?: Card[]) {
  const {
    cards: loadedCards,
    total: batchedTotal,
    loaded: batchedLoaded,
    isLoading: batchedIsLoading,
    error: batchedError,
  } = useBatchedCards(deckId ?? null);

  const [originalCards, setOriginalCards] = useState<Card[]>(initialCards ?? []);
  const [cards, setCards] = useState<Card[]>(initialCards ?? []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [isReversed, setIsReversed] = useState(false);
  const [isDictation, setIsDictation] = useState(false);
  const [isCardMode, setIsCardMode] = useState(false);
  const [studyMode, setStudyModeState] = useState<StudyMode>("order-infinite");
  const [groupSize, setGroupSizeState] = useState(0);
  const [currentGroup, setCurrentGroup] = useState(0);
  const [groupOrder, setGroupOrder] = useState<number[]>([]);

  const total = initialCards ? initialCards.length : batchedTotal;
  const loaded = initialCards ? initialCards.length : batchedLoaded;
  const isLoading = initialCards ? false : batchedIsLoading;
  const error = initialCards ? null : batchedError;
  const progress = total > 0 ? Math.round((loaded / total) * 100) : 0;

  const shuffleCards = (cardArray: Card[]): Card[] => {
    const shuffled = [...cardArray];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const a = shuffled[i];
      const b = shuffled[j];
      if (a === undefined || b === undefined) continue;
      shuffled[i] = b;
      shuffled[j] = a;
    }
    return shuffled;
  };

  const totalGroups = groupSize > 0 ? Math.ceil(cards.length / groupSize) : 1;
  const groupStart = groupSize > 0 ? currentGroup * groupSize : 0;
  const groupEnd = groupSize > 0 ? Math.min(groupStart + groupSize, cards.length) : cards.length;

  const shuffledGroupIds = (numGroups = totalGroups): number[] => {
    const ids = Array.from({ length: numGroups }, (_, index) => index);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const a = ids[i];
      const b = ids[j];
      if (a === undefined || b === undefined) continue;
      ids[i] = b;
      ids[j] = a;
    }
    return ids;
  };

  const shuffleGroupSlice = (
    groupId: number,
    randomMode = studyMode.startsWith("random"),
    size = groupSize
  ): void => {
    if (!randomMode || size <= 0) return;
    const start = groupId * size;
    const end = Math.min(start + size, cards.length);
    if (end - start <= 1) return;

    const next = [...cards];
    for (let i = end - 1; i > start; i--) {
      const j = start + Math.floor(Math.random() * (i - start + 1));
      const a = next[i];
      const b = next[j];
      if (a === undefined || b === undefined) continue;
      next[i] = b;
      next[j] = a;
    }
    setCards(next);
  };

  const enterGroup = (groupId: number) => {
    if (groupId < 0 || groupId >= totalGroups) return;
    setCurrentGroup(groupId);
    setShowAnswer(false);
    if (studyMode.startsWith("random")) {
      shuffleGroupSlice(groupId);
    }
    setCurrentIndex(groupId * groupSize);
  };

  useEffect(() => {
    if (initialCards) return;
    if (!batchedIsLoading) {
      setOriginalCards(loadedCards);
      setCards(loadedCards);
      if (groupSize > 0) {
        setGroupOrder(shuffledGroupIds());
      }
      setCurrentIndex(0);
      setShowAnswer(false);
      setIsReversed(false);
      setIsDictation(false);
      setIsCardMode(false);
      setCurrentGroup(0);
    }
  }, [batchedIsLoading, loadedCards, initialCards]);

  const findNextIndex = (from: number, direction: 1 | -1): number => {
    const start = groupSize > 0 ? groupStart : 0;
    const end = groupSize > 0 ? groupEnd : cards.length;
    const range = end - start;
    if (range <= 0) return from;

    if (studyMode.startsWith("random") && groupSize === 0) {
      if (range <= 1) return from;
      let next = from;
      while (next === from) {
        next = start + Math.floor(Math.random() * range);
      }
      return next;
    }

    const relativeIndex = from - start;
    return start + ((((relativeIndex + direction) % range) + range) % range);
  };

  const setGroupSize = (size: number) => {
    setGroupSizeState(size);
    if (size > 0) {
      setGroupOrder(shuffledGroupIds(Math.ceil(cards.length / size)));
    } else {
      setGroupOrder([]);
    }
    setCurrentGroup(0);
    setCurrentIndex(0);
    setShowAnswer(false);
    if (studyMode.startsWith("random") && size > 0) {
      shuffleGroupSlice(0, studyMode.startsWith("random"), size);
    }
  };

  const goToGroup = (group: number) => {
    enterGroup(group);
  };

  const nextGroup = () => goToGroup(currentGroup + 1);
  const prevGroup = () => goToGroup(currentGroup - 1);

  const nextCard = () => {
    if (studyMode.startsWith("random") && groupSize > 0) {
      if (currentIndex >= groupEnd - 1) {
        const position = groupOrder.indexOf(currentGroup);
        const nextPosition = position + 1;
        if (nextPosition < groupOrder.length) {
          const nextGroupId = groupOrder[nextPosition];
          if (nextGroupId !== undefined) enterGroup(nextGroupId);
        } else {
          const rebuilt = shuffledGroupIds();
          setGroupOrder(rebuilt);
          const firstGroupId = rebuilt[0];
          if (firstGroupId !== undefined) enterGroup(firstGroupId);
        }
      } else {
        setCurrentIndex(currentIndex + 1);
      }
    } else {
      setCurrentIndex(findNextIndex(currentIndex, 1));
    }
    setShowAnswer(false);
  };

  const prevCard = () => {
    setCurrentIndex(findNextIndex(currentIndex, -1));
    setShowAnswer(false);
  };

  const setStudyMode = (next: StudyMode) => {
    const wasRandom = studyMode.startsWith("random");
    const willRandom = next.startsWith("random");
    setStudyModeState(next);

    if (!wasRandom && willRandom && groupSize > 0) {
      setGroupOrder(shuffledGroupIds());
      shuffleGroupSlice(currentGroup, willRandom);
    }
    if (wasRandom && !willRandom) {
      setCards(originalCards);
      if (groupSize > 0) {
        setCurrentIndex(currentGroup * groupSize);
        setShowAnswer(false);
      }
    }
  };

  const currentCard = cards[currentIndex] ?? null;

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
    groupOrder,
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
