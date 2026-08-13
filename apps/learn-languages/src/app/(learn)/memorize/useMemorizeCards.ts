import { useState, useEffect } from "react";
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
  const [studyMode, setStudyModeState] = useState<StudyMode>("order-infinite");
  const [groupSize, setGroupSizeState] = useState(0);
  const [currentGroup, setCurrentGroup] = useState(0);
  const [groupOrder, setGroupOrder] = useState<number[]>([]);

  const total = initialCards ? initialCards.length : batchedTotal;
  const loaded = initialCards ? initialCards.length : batchedLoaded;
  const isLoading = initialCards ? false : batchedIsLoading;
  const error = initialCards ? null : batchedError;
  const progress = total > 0 ? Math.round((loaded / total) * 100) : 0;

  const shuffleCards = (cardArray: ActionOutputCard[]): ActionOutputCard[] => {
    const shuffled = [...cardArray];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  const totalGroups = groupSize > 0 ? Math.ceil(cards.length / groupSize) : 1;
  const groupStart = groupSize > 0 ? currentGroup * groupSize : 0;
  const groupEnd = groupSize > 0 ? Math.min(groupStart + groupSize, cards.length) : cards.length;

  const shuffledGroupIds = (numGroups = totalGroups): number[] => {
    const ids = Array.from({ length: numGroups }, (_, i) => i);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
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
      [next[i], next[j]] = [next[j], next[i]];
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
      /* eslint-disable react-hooks/set-state-in-effect -- memorize card queue requires effect-driven state sync */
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
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [batchedIsLoading, loadedCards, initialCards]);

  const findNextIndex = (from: number, direction: 1 | -1): number => {
    const start = groupSize > 0 ? groupStart : 0;
    const end = groupSize > 0 ? groupEnd : cards.length;
    const range = end - start;

    if (studyMode.startsWith("random") && groupSize === 0) {
      if (range <= 1) return from;
      let next;
      do {
        next = start + Math.floor(Math.random() * range);
      } while (next === from);
      return next;
    }

    const relIdx = from - start;
    return start + ((((relIdx + direction) % range) + range) % range);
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
        const pos = groupOrder.indexOf(currentGroup);
        const nextPos = pos + 1;
        if (nextPos < groupOrder.length) {
          enterGroup(groupOrder[nextPos]);
        } else {
          const rebuilt = shuffledGroupIds();
          setGroupOrder(rebuilt);
          enterGroup(rebuilt[0]);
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
