"use client";

import { useCallback, useMemo, useState } from "react";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";
import {
  computeCardSize,
  computeLayout,
  generatePlacements,
  hashSeed,
  type CardPlacement,
  type WallLayout,
} from "./word-wall-layout";

export interface WordWallState {
  /** 当前容器几何（决定 maxFit）。 */
  layout: WallLayout;
  cardW: number;
  cardH: number;
  /** seekbar 当前值（每批卡片数，受 maxFit 与卡片总量夹取）。 */
  cardCount: number;
  /** 当前批次索引。 */
  batch: number;
  /** 当前批次内的卡片。 */
  batchCards: ActionOutputCard[];
  /** 与 batchCards 对齐的随机坐标。 */
  placements: CardPlacement[];
  /** 总批次数。 */
  totalBatches: number;
  /** seekbar 上限 = min(maxFit, 卡片总数)。 */
  countMax: number;
  /** 容器是否小到放不下任何卡片。 */
  tooSmall: boolean;
  /** 切批时是否重新打乱位置；关闭则各批共用同一套固定槽位。 */
  shuffleBatch: boolean;
  /** 布局版本：变化时卡片应重置翻转/拖拽等内部状态（用作 React key）。 */
  placementVersion: string;
  setContainerSize: (w: number, h: number) => void;
  setCardCount: (n: number) => void;
  setShuffleBatch: (v: boolean) => void;
  dragCard: (id: number, pos: CardPlacement) => void;
  nextBatch: () => void;
  prevBatch: () => void;
  reshuffle: () => void;
}

/**
 * 词墙状态管理：批次切片 + 随机无重叠布局 + 容器响应。
 *
 * 几何纯函数见 {@link "./word-wall-layout"}；本 hook 仅负责把几何结果与卡片数据、
 * 用户操作（切批/改数量/重排）粘合，保持 React 渲染层（WordWall）单薄。
 */
export function useWordWall(cards: ActionOutputCard[], containerW: number, containerH: number): WordWallState {
  const [size, setSize] = useState({ w: containerW, h: containerH });
  const [userCardCount, setUserCardCount] = useState<number | null>(null);
  const [batch, setBatch] = useState(0);
  const [shuffleNonce, setShuffleNonce] = useState(0);
  const [shuffleBatch, setShuffleBatch] = useState(true);

  const { w: cardW, h: cardH } = computeCardSize(size.w);

  const layout = useMemo(
    () => computeLayout(size.w, size.h, cardW, cardH),
    [size.w, size.h, cardW, cardH],
  );

  const countMax = Math.max(1, Math.min(layout.maxFit, cards.length));

  const defaultCount = Math.max(1, Math.floor(countMax / 2));
  const effectiveCount = Math.min(userCardCount ?? defaultCount, countMax);
  const totalBatches = Math.max(1, Math.ceil(cards.length / effectiveCount));
  const safeBatch = Math.min(batch, totalBatches - 1);

  const batchCards = useMemo(() => {
    const start = safeBatch * effectiveCount;
    return cards.slice(start, start + effectiveCount);
  }, [cards, safeBatch, effectiveCount]);

  const placementSeed = shuffleBatch ? hashSeed(safeBatch, shuffleNonce) : hashSeed(shuffleNonce);

  const basePlacements = useMemo(
    () => generatePlacements(layout, effectiveCount, cardW, cardH, placementSeed),
    [layout, effectiveCount, placementSeed, cardW, cardH],
  );

  // 手动拖拽产生的位置覆盖。当布局输入变化（resize/改数量/换批/重排）时，用「渲染期调整状态」
  // 模式清空，避免 setState-in-effect；未拖拽的卡片随新布局自动重排。
  const baseKey = `${layout.W}x${layout.H}|${effectiveCount}|${placementSeed}`;
  const [lastBaseKey, setLastBaseKey] = useState(baseKey);
  const [overrides, setOverrides] = useState<Record<number, CardPlacement>>({});
  if (lastBaseKey !== baseKey) {
    setLastBaseKey(baseKey);
    setOverrides({});
  }

  const placements = useMemo(
    () =>
      basePlacements.map((p, i) => {
        const c = batchCards[i];
        return c && overrides[c.id] ? overrides[c.id] : p;
      }),
    [basePlacements, batchCards, overrides],
  );

  const dragCard = useCallback((id: number, pos: CardPlacement) => {
    setOverrides((prev) => ({ ...prev, [id]: pos }));
  }, []);

  const placementVersion = `${effectiveCount}-${safeBatch}-${shuffleNonce}`;

  const setContainerSize = useCallback((w: number, h: number) => {
    setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
  }, []);

  const setCardCount = useCallback(
    (n: number) => {
      setUserCardCount(Math.max(1, Math.min(n, countMax)));
      setBatch(0);
    },
    [countMax],
  );

  const nextBatch = useCallback(() => setBatch((b) => Math.min(b + 1, totalBatches - 1)), [totalBatches]);
  const prevBatch = useCallback(() => setBatch((b) => Math.max(b - 1, 0)), []);
  const reshuffle = useCallback(() => setShuffleNonce((n) => n + 1), []);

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
    dragCard,
    nextBatch,
    prevBatch,
    reshuffle,
  };
}
