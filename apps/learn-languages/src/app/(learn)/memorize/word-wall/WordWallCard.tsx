"use client";

import { useState } from "react";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { getFrontText, getPrimaryDefinition } from "../card-text";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";

interface WordWallCardProps {
  card: ActionOutputCard;
  isReversed: boolean;
  isAudioLoading: boolean;
  isLoggedIn?: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
}

/** 截断长释义，保证小卡背面不溢出。 */
function truncate(s: string, max = 56): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/**
 * 词墙中的单张卡片：点击翻转（CSS 3D），正面单词 / 背面首条释义。
 *
 * 翻转状态为组件内部 state（高内聚）；批次切换导致 remount 时自然复位。
 * 朗读统一走 SpeakButtons（项目唯一 TTS UI），外层 onClick 不应被朗读触发，
 * 故朗读按钮包裹 stopPropagation 容器。
 */
export function WordWallCard({
  card,
  isReversed,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
}: WordWallCardProps) {
  const [flipped, setFlipped] = useState(false);

  const frontText = getFrontText(card, isReversed);
  const backText = getPrimaryDefinition(card, isReversed);

  const handlePlay = async (text: string) => onPlayText(text);
  const handleRegenerate = async (text: string) => onPlayText(text, true);

  const flip = () => setFlipped((f) => !f);
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <div
      className="group h-full w-full cursor-pointer [perspective:1000px]"
      onClick={flip}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          flip();
        }
      }}
    >
      <div
        className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]"
        style={{ transform: flipped ? "rotateY(180deg)" : "none" }}
      >
        {/* 正面 */}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl border border-gray-200 bg-white p-2 text-center shadow-sm [backface-visibility:hidden]">
          <span className="line-clamp-3 text-base font-semibold text-gray-900">{frontText}</span>
          {!isReversed && card.ipa && (
            <span className="font-mono text-[11px] text-gray-500">[{card.ipa}]</span>
          )}
          <span
            onClick={stop}
            className="absolute bottom-1 right-1 opacity-0 transition-opacity group-hover:opacity-100"
          >
            <SpeakButtons
              text={frontText}
              playOrReplay={handlePlay}
              regenerate={handleRegenerate}
              isLoading={isAudioLoading}
              isLoggedIn={isLoggedIn}
              size={14}
            />
          </span>
        </div>

        {/* 背面 */}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl border border-primary-300 bg-primary-50 p-2 text-center shadow-sm [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <span className="line-clamp-4 text-xs text-gray-800">{truncate(backText)}</span>
          <span onClick={stop} className="absolute bottom-1 right-1">
            <SpeakButtons
              text={backText}
              playOrReplay={handlePlay}
              regenerate={handleRegenerate}
              isLoading={isAudioLoading}
              isLoggedIn={isLoggedIn}
              size={14}
            />
          </span>
        </div>
      </div>
    </div>
  );
}
