"use client";

import { useRef, useState } from "react";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";
import type { CardPlacement } from "./word-wall-layout";
import { useDictionaryLookup } from "@/hooks/useDictionaryLookup";
import { Card } from "@goddonebianu/design-system/card";
import {
  CardFrontFace,
  CardBackFace,
  memorizeFont,
} from "../card-faces";

interface WordWallCardProps {
  card: ActionOutputCard;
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
  // isReversed 只设初始翻转面，不传给 faces —— 否则 content-swap + 翻转 = 双重反转
  const [flipped, setFlipped] = useState(isReversed);
  const [grabbing, setGrabbing] = useState(false);
  const { onWordClick, dictionaryModal } = useDictionaryLookup(card.queryLang);

  const parentBounds = () => {
    const rect = rootRef.current?.parentElement?.getBoundingClientRect();
    return rect ? { width: rect.width, height: rect.height } : { width: 0, height: 0 };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    drag.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
    setGrabbing(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const s = drag.current;
    if (!s) return;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;
    if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) s.moved = true;
    const b = parentBounds();
    const maxX = Math.max(0, b.width - cardW);
    const maxY = Math.max(0, b.height - cardH);
    onDrag({
      x: Math.max(0, Math.min(s.origX + dx, maxX)),
      y: Math.max(0, Math.min(s.origY + dy, maxY)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const s = drag.current;
    drag.current = null;
    if (!s) return;
    setGrabbing(false);
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    if (!s.moved) setFlipped((f) => !f);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setFlipped((f) => !f);
    }
  };

  // 两处 header 共享 drag.current 安全：backface-visibility:hidden 使同一时刻仅一个 face 可交互。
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
        className={`absolute ${memorizeFont.className}`}
        style={{ left: pos.x, top: pos.y, width: cardW, height: cardH }}
      >
        <div
          className="flex h-full w-full flex-col [perspective:1000px]"
          style={{ height: "100%", width: "100%" }}
          role="button"
          tabIndex={0}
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
                className="flex min-h-0 flex-1 items-center justify-center rounded-b-xl border-t-0"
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
            <div className="absolute inset-0 flex flex-col [backface-visibility:hidden] [transform:rotateY(180deg)]">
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
