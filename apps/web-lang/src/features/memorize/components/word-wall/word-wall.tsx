/**
 * Word-wall view: measure container → compute geometry → place cards.
 *
 * The render layer only measures, positions and hosts the toolbar; geometry
 * and state live in `use-word-wall` / `word-wall-layout`.
 */
import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { ChevronLeft, ChevronRight, RefreshCw, RotateCcw, Shuffle } from "lucide-react";

import { Button } from "@goddonebianu/design-system/button";
import { Range } from "@goddonebianu/design-system/range";
import { HStack, VStack } from "@goddonebianu/design-system/stack";

import type { Card as CardData } from "@/features/cards/types";

import { useWordWall } from "./use-word-wall";
import { WordWallCard } from "./word-wall-card";

interface WordWallProps {
  cards: CardData[];
  isReversed: boolean;
  onToggleReverse: () => void;
  isAudioLoading: boolean;
  isLoggedIn?: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
}

const WALL_HEIGHT = "min(78dvh, 760px)";

export function WordWall({
  cards,
  isReversed,
  onToggleReverse,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
}: WordWallProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const wall = useWordWall(cards, 0, 0);

  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const measure = () => {
      const rect = element.getBoundingClientRect();
      wall.setContainerSize(rect.width, rect.height);
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [wall.setContainerSize]);

  const atFirst = wall.batch <= 0;
  const atLast = wall.batch >= wall.totalBatches - 1;

  return (
    <div className="relative [margin-right:calc(50%_-_50vw)] [margin-left:calc(50%_-_50vw)] w-screen">
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6">
        <VStack gap={3} align="stretch">
          <div
            ref={containerRef}
            className="relative w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
            style={{ height: WALL_HEIGHT }}
          >
            {wall.tooSmall ? (
              <div className="flex h-full items-center justify-center px-6 text-center text-sm text-gray-500">
                {t("memorize.review.wallTooSmall")}
              </div>
            ) : wall.batchCards.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                {t("memorize.review.wallEmpty")}
              </div>
            ) : (
              wall.batchCards.map((card, index) => {
                const position = wall.placements[index];
                if (!position) return null;
                return (
                  <WordWallCard
                    key={`${card.id}-${wall.placementVersion}-${isReversed}`}
                    card={card}
                    pos={position}
                    cardW={wall.cardW}
                    cardH={wall.cardH}
                    isReversed={isReversed}
                    isAudioLoading={isAudioLoading}
                    isLoggedIn={isLoggedIn}
                    onPlayText={onPlayText}
                    onDrag={(next) => wall.dragSlot(index, next)}
                  />
                );
              })
            )}
          </div>

          <VStack gap={1} align="stretch">
            <HStack justify="between" className="text-sm text-gray-500">
              <span>{t("memorize.review.wallCardCount")}</span>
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

          <HStack justify="center" gap={3}>
            <Button
              variant="secondary"
              size="lg"
              onClick={wall.prevBatch}
              disabled={atFirst}
              leftIcon={<ChevronLeft className="h-5 w-5" />}
            >
              {t("memorize.review.wallPrevBatch")}
            </Button>
            <span className="min-w-[64px] text-center text-base text-gray-500">
              {t("memorize.review.groupProgress", {
                current: wall.batch + 1,
                total: wall.totalBatches,
              })}
            </span>
            <Button
              variant="secondary"
              size="lg"
              onClick={wall.nextBatch}
              disabled={atLast}
              rightIcon={<ChevronRight className="h-5 w-5" />}
            >
              {t("memorize.review.wallNextBatch")}
            </Button>
          </HStack>

          <HStack justify="center" gap={3}>
            <Button
              variant="secondary"
              size="lg"
              onClick={onToggleReverse}
              selected={isReversed}
              leftIcon={<RotateCcw className="h-5 w-5" />}
            >
              {t("memorize.review.reverse")}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => wall.setShuffleBatch(!wall.shuffleBatch)}
              selected={wall.shuffleBatch}
              leftIcon={<Shuffle className="h-5 w-5" />}
            >
              {t("memorize.review.wallShuffleBatch")}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={wall.reshuffle}
              disabled={wall.tooSmall || wall.batchCards.length === 0}
              leftIcon={<RefreshCw className="h-5 w-5" />}
            >
              {t("memorize.review.wallReshuffle")}
            </Button>
          </HStack>
        </VStack>
      </div>
    </div>
  );
}
