/**
 * One draggable, flippable card on the word wall.
 *
 * Dragging is a 3px-threshold pointer gesture implemented on the header strip;
 * a tap without movement flips the card. Both faces share the drag handlers
 * safely because `backface-visibility: hidden` leaves only one interactable.
 */
import { useRef, useState } from "react";

import { Card } from "@goddonebianu/design-system/card";
import type { Card as CardData } from "@/features/cards/types";
import { useDictionaryLookup } from "@/hooks/use-dictionary-lookup";

import { CardBackFace, CardFrontFace, memorizeFontClassName } from "../card-faces";
import type { CardPlacement } from "./word-wall-layout";

interface WordWallCardProps {
  card: CardData;
  pos: CardPlacement;
  cardW: number;
  cardH: number;
  isReversed: boolean;
  isAudioLoading: boolean;
  isLoggedIn?: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
  onDrag: (pos: CardPlacement) => void;
}

const DRAG_THRESHOLD = 3;

interface DragState {
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  moved: boolean;
}

export function WordWallCard({
  card,
  pos,
  cardW,
  cardH,
  isReversed,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
  onDrag,
}: WordWallCardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  // isReversed only seeds the initial face; passing it to the faces too would
  // double-invert (content swap + flip).
  const [flipped, setFlipped] = useState(isReversed);
  const [grabbing, setGrabbing] = useState(false);
  const { onWordClick, dictionaryModal } = useDictionaryLookup(card.queryLang);

  const parentBounds = () => {
    const rect = rootRef.current?.parentElement?.getBoundingClientRect();
    return rect ? { width: rect.width, height: rect.height } : { width: 0, height: 0 };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    drag.current = {
      startX: event.clientX,
      startY: event.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
    setGrabbing(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) state.moved = true;
    const bounds = parentBounds();
    const maxX = Math.max(0, bounds.width - cardW);
    const maxY = Math.max(0, bounds.height - cardH);
    onDrag({
      x: Math.max(0, Math.min(state.origX + dx, maxX)),
      y: Math.max(0, Math.min(state.origY + dy, maxY)),
    });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    drag.current = null;
    if (!state) return;
    setGrabbing(false);
    event.currentTarget.releasePointerCapture(event.pointerId);
    if (!state.moved) setFlipped((current) => !current);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setFlipped((current) => !current);
    }
  };

  const headerHandlers = {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerUp,
  };

  const headerBase = `flex h-7 w-full shrink-0 touch-none items-center rounded-t-xl border border-b-0 bg-gray-100/60 ${
    grabbing ? "cursor-grabbing" : "cursor-grab"
  } hover:bg-gray-200/60`;

  return (
    <>
      <div
        ref={rootRef}
        className={`absolute ${memorizeFontClassName}`}
        style={{ left: pos.x, top: pos.y, width: cardW, height: cardH }}
      >
        <div
          className="flex h-full w-full flex-col [perspective:1000px]"
          role="button"
          tabIndex={0}
          aria-label={card.word}
          onKeyDown={handleKeyDown}
        >
          <div
            className="relative min-h-0 w-full flex-1 transition-transform duration-500 [transform-style:preserve-3d]"
            style={{ transform: flipped ? "rotateY(180deg)" : "none" }}
          >
            <div className="absolute inset-0 flex flex-col [backface-visibility:hidden]">
              <div {...headerHandlers} className={`${headerBase} border-gray-200`} />
              <Card
                variant="flat"
                padding="sm"
                className="flex min-h-0 flex-1 items-center justify-center rounded-t-none border-t-0"
              >
                <CardFrontFace
                  card={card}
                  isReversed={false}
                  isAudioLoading={isAudioLoading}
                  isLoggedIn={isLoggedIn}
                  onPlayText={onPlayText}
                />
              </Card>
            </div>
            <div className="absolute inset-0 flex [transform:rotateY(180deg)] flex-col [backface-visibility:hidden]">
              <div {...headerHandlers} className={`${headerBase} border-primary-300`} />
              <div className="flex min-h-0 flex-1 flex-col items-center gap-2 overflow-y-auto rounded-b-xl border border-t-0 border-primary-300 bg-gray-50 p-4">
                <CardBackFace
                  card={card}
                  isReversed={false}
                  isAudioLoading={isAudioLoading}
                  isLoggedIn={isLoggedIn}
                  onPlayText={onPlayText}
                  onClickWord={onWordClick}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      {dictionaryModal}
    </>
  );
}
