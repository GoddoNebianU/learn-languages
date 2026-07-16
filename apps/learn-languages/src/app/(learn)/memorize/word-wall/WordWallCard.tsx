"use client";

import { useRef, useState } from "react";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";
import { WALL_CARD_W, WALL_CARD_H } from "./useWordWall";
import type { CardPlacement } from "./word-wall-layout";
import {
  CardFrontFace,
  CardBackFace,
  CardReversedSpeak,
  memorizeFont,
  useDictionaryLookup,
} from "../card-faces";

interface WordWallCardProps {
  card: ActionOutputCard;
  pos: CardPlacement;
  isReversed: boolean;
  isAudioLoading: boolean;
  isLoggedIn?: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
  onDrag: (id: number, pos: CardPlacement) => void;
}

const DRAG_THRESHOLD = 3;

interface DragState {
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  moved: boolean;
  onControl: boolean;
}

export function WordWallCard({
  card,
  pos,
  isReversed,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
  onDrag,
}: WordWallCardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [grabbing, setGrabbing] = useState(false);
  const { onClickWord, modal } = useDictionaryLookup(card.queryLang);

  const parentBounds = () => {
    const rect = rootRef.current?.parentElement?.getBoundingClientRect();
    return rect ? { width: rect.width, height: rect.height } : { width: 0, height: 0 };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const onControl = !!(e.target as HTMLElement).closest("[data-no-drag]");
    drag.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
      onControl,
    };
    if (!onControl) {
      setGrabbing(true);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const s = drag.current;
    if (!s || s.onControl) return;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;
    if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) s.moved = true;
    const b = parentBounds();
    const maxX = Math.max(0, b.width - WALL_CARD_W);
    const maxY = Math.max(0, b.height - WALL_CARD_H);
    onDrag(card.id, {
      x: Math.max(0, Math.min(s.origX + dx, maxX)),
      y: Math.max(0, Math.min(s.origY + dy, maxY)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const s = drag.current;
    drag.current = null;
    if (!s) return;
    if (!s.onControl) {
      setGrabbing(false);
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      if (!s.moved) setFlipped((f) => !f);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setFlipped((f) => !f);
    }
  };

  return (
    <>
      <div
        ref={rootRef}
        className={`absolute ${memorizeFont.className}`}
        style={{ left: pos.x, top: pos.y, width: WALL_CARD_W, height: WALL_CARD_H }}
      >
        <div
          className={`touch-none select-none [perspective:1000px] ${grabbing ? "cursor-grabbing" : "cursor-grab"}`}
          style={{ height: "100%", width: "100%" }}
          role="button"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div
            className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]"
            style={{ transform: flipped ? "rotateY(180deg)" : "none" }}
          >
            <div className="absolute inset-0 flex items-center justify-center rounded-xl border border-gray-200 bg-white p-4 shadow-sm [backface-visibility:hidden]">
              <CardFrontFace
                card={card}
                isReversed={isReversed}
                isAudioLoading={isAudioLoading}
                isLoggedIn={isLoggedIn}
                onPlayText={onPlayText}
              />
            </div>
            <div className="absolute inset-0 flex flex-col items-center gap-2 overflow-y-auto rounded-xl border border-primary-300 bg-gray-50 p-4 [backface-visibility:hidden] [transform:rotateY(180deg)]">
              <CardBackFace
                card={card}
                isReversed={isReversed}
                isAudioLoading={isAudioLoading}
                isLoggedIn={isLoggedIn}
                onPlayText={onPlayText}
                onClickWord={onClickWord}
              />
              {isReversed && (
                <CardReversedSpeak
                  card={card}
                  isAudioLoading={isAudioLoading}
                  isLoggedIn={isLoggedIn}
                  onPlayText={onPlayText}
                />
              )}
            </div>
          </div>
        </div>
      </div>
      {modal}
    </>
  );
}
