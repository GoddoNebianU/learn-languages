"use client";

import { useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, RefreshCw, Shuffle, RotateCcw } from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { HStack, VStack } from "@goddonebianu/design-system/stack";
import { Range } from "@goddonebianu/design-system/range";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";
import { useWordWall } from "./useWordWall";
import { WordWallCard } from "./WordWallCard";

interface WordWallProps {
  cards: ActionOutputCard[];
  isReversed: boolean;
  onToggleReverse: () => void;
  isAudioLoading: boolean;
  isLoggedIn?: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
}

const WALL_HEIGHT = "min(78dvh, 760px)";

/**
 * 词墙视图：测量容器 → 计算几何 → 随机无重叠放置卡片。
 *
 * 渲染层只负责「量尺寸 + 把坐标贴到 absolute 卡片上 + 工具栏」，
 * 几何与状态全部委托给 {@link useWordWall} / {@link word-wall-layout}。
 */
export function WordWall({
  cards,
  isReversed,
  onToggleReverse,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
}: WordWallProps) {
  const t = useTranslations("memorize.review");
  const containerRef = useRef<HTMLDivElement>(null);
  const wall = useWordWall(cards, 0, 0);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      wall.setContainerSize(rect.width, rect.height);
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [wall.setContainerSize]);

  const atFirst = wall.batch <= 0;
  const atLast = wall.batch >= wall.totalBatches - 1;

  return (
    <div className="relative [margin-right:calc(50%_-_50vw)] [margin-left:calc(50%_-_50vw)] w-screen">
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6">
        <VStack gap={3} align="stretch">
          {/* 卡片墙主体（relative + absolute 定位） */}
          <div
            ref={containerRef}
            className="relative w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
            style={{ height: WALL_HEIGHT }}
          >
            {wall.tooSmall ? (
              <div className="flex h-full items-center justify-center px-6 text-center text-sm text-gray-500">
                {t("wallTooSmall")}
              </div>
            ) : wall.batchCards.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                {t("wallEmpty")}
              </div>
            ) : (
              wall.batchCards.map((card, i) => {
                const pos = wall.placements[i];
                if (!pos) return null;
                return (
                  <WordWallCard
                    key={`${card.id}-${wall.placementVersion}-${isReversed}`}
                    card={card}
                    pos={pos}
                    cardW={wall.cardW}
                    cardH={wall.cardH}
                    isReversed={isReversed}
                    isAudioLoading={isAudioLoading}
                    isLoggedIn={isLoggedIn}
                    onPlayText={onPlayText}
                    onDrag={(pos) => wall.dragSlot(i, pos)}
                  />
                );
              })
            )}
          </div>

          {/* seekbar：卡片数量（上限 = 必然重叠阈值 − 1） */}
          <VStack gap={1} align="stretch">
            <HStack justify="between" className="text-sm text-gray-500">
              <span>{t("wallCardCount")}</span>
              <span>
                {wall.cardCount} / {wall.countMax}
              </span>
            </HStack>
            <Range
              value={wall.cardCount}
              min={1}
              max={wall.countMax}
              onChange={wall.setCardCount}
              disabled={wall.tooSmall || cards.length <= 1}
              className="h-[18px]"
            />
          </VStack>

          {/* 批次导航 */}
          <HStack justify="center" gap={3}>
            <Button
              variant="secondary"
              size="lg"
              onClick={wall.prevBatch}
              disabled={atFirst}
              leftIcon={<ChevronLeft className="h-5 w-5" />}
            >
              {t("wallPrevBatch")}
            </Button>
            <span className="min-w-[64px] text-center text-base text-gray-500">
              {t("groupProgress", { current: wall.batch + 1, total: wall.totalBatches })}
            </span>
            <Button
              variant="secondary"
              size="lg"
              onClick={wall.nextBatch}
              disabled={atLast}
              rightIcon={<ChevronRight className="h-5 w-5" />}
            >
              {t("wallNextBatch")}
            </Button>
          </HStack>

          {/* 布局控制：切批是否打乱 + 立即重排 */}
          <HStack justify="center" gap={3}>
            <Button
              variant="secondary"
              size="lg"
              onClick={onToggleReverse}
              selected={isReversed}
              leftIcon={<RotateCcw className="h-5 w-5" />}
            >
              {t("reverse")}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => wall.setShuffleBatch(!wall.shuffleBatch)}
              selected={wall.shuffleBatch}
              leftIcon={<Shuffle className="h-5 w-5" />}
            >
              {t("wallShuffleBatch")}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={wall.reshuffle}
              disabled={wall.tooSmall || wall.batchCards.length === 0}
              leftIcon={<RefreshCw className="h-5 w-5" />}
            >
              {t("wallReshuffle")}
            </Button>
          </HStack>
        </VStack>
      </div>
    </div>
  );
}
