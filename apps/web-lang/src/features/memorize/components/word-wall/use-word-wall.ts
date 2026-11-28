/**
 * Word-wall state: batch slicing + non-overlapping layout + container resize.
 *
 * Pure geometry lives in `word-wall-layout.ts`; this hook only glues it to the
 * card list and user actions. React Compiler handles memoization.
 */
import { useState } from "react";

import type { Card } from "@/features/cards/types";

import {
  computeCardSize,
  computeLayout,
  generatePlacements,
  hashSeed,
  type CardPlacement,
  type WallLayout,
} from "./word-wall-layout";

export interface WordWallState {
  layout: WallLayout;
  cardW: number;
  cardH: number;
  cardCount: number;
  batch: number;
  batchCards: Card[];
  placements: CardPlacement[];
  totalBatches: number;
  countMax: number;
  tooSmall: boolean;
  shuffleBatch: boolean;
  placementVersion: string;
  setContainerSize: (w: number, h: number) => void;
  setCardCount: (n: number) => void;
  setShuffleBatch: (v: boolean) => void;
  dragSlot: (slotIndex: number, pos: CardPlacement) => void;
  nextBatch: () => void;
  prevBatch: () => void;
  reshuffle: () => void;
}

export function useWordWall(cards: Card[], containerW: number, containerH: number): WordWallState {
  const [size, setSize] = useState({ w: containerW, h: containerH });
  const [userCardCount, setUserCardCount] = useState<number | null>(null);
  const [batch, setBatch] = useState(0);
  const [shuffleNonce, setShuffleNonce] = useState(0);
  const [shuffleBatch, setShuffleBatch] = useState(true);

  const { w: cardW, h: cardH } = computeCardSize(size.w);
  const layout = computeLayout(size.w, size.h, cardW, cardH);
  const countMax = Math.max(1, Math.min(layout.maxFit, cards.length));

  const defaultCount = Math.max(1, Math.floor(countMax / 2));
  const effectiveCount = Math.min(userCardCount ?? defaultCount, countMax);
  const totalBatches = Math.max(1, Math.ceil(cards.length / effectiveCount));
  const safeBatch = Math.min(batch, totalBatches - 1);

  const start = safeBatch * effectiveCount;
  const batchCards = cards.slice(start, start + effectiveCount);

  const placementSeed = shuffleBatch ? hashSeed(safeBatch, shuffleNonce) : hashSeed(shuffleNonce);
  const basePlacements = generatePlacements(layout, effectiveCount, cardW, cardH, placementSeed);

  // Dragging is tracked per slot, not per card id: in fixed mode every batch
  // shares the same base slots (seed excludes batch), so overrides survive a
  // batch switch. Shuffle mode includes the batch in the seed, which clears
  // overrides on switch. Any layout/count/reshuffle change also clears them.
  const baseKey = `${layout.W}x${layout.H}|${effectiveCount}|${placementSeed}`;
  const [lastBaseKey, setLastBaseKey] = useState(baseKey);
  const [overrides, setOverrides] = useState<Record<number, CardPlacement>>({});
  if (lastBaseKey !== baseKey) {
    setLastBaseKey(baseKey);
    setOverrides({});
  }

  const placements = basePlacements.map((placement, index) => overrides[index] ?? placement);

  const dragSlot = (slotIndex: number, position: CardPlacement) => {
    setOverrides((previous) => ({ ...previous, [slotIndex]: position }));
  };

  const placementVersion = `${effectiveCount}-${safeBatch}-${shuffleNonce}`;

  const setContainerSize = (w: number, h: number) => {
    setSize((previous) => (previous.w === w && previous.h === h ? previous : { w, h }));
  };

  const setCardCount = (n: number) => {
    setUserCardCount(Math.max(1, Math.min(n, countMax)));
    setBatch(0);
  };

  const nextBatch = () => setBatch((current) => Math.min(current + 1, totalBatches - 1));
  const prevBatch = () => setBatch((current) => Math.max(current - 1, 0));
  const reshuffle = () => setShuffleNonce((current) => current + 1);

  return {
    layout,
    cardW,
    cardH,
    cardCount: effectiveCount,
    batch: safeBatch,
    batchCards,
    placements,
    totalBatches,
    countMax,
    tooSmall: layout.maxFit <= 0,
    shuffleBatch,
    placementVersion,
    setContainerSize,
    setCardCount,
    setShuffleBatch,
    dragSlot,
    nextBatch,
    prevBatch,
    reshuffle,
  };
}
