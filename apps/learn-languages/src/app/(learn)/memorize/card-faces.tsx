"use client";

import type { ReactNode } from "react";
import localFont from "next/font/local";
import { VStack } from "@goddonebianu/design-system/stack";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { ClickableWords } from "@/components/ui/ClickableWords";
import { formatIpaDisplay } from "@/utils/string";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";
import { getFrontText, getBackText } from "./card-text";

export const memorizeFont = localFont({
  src: "../../../../public/fonts/NotoNaskhArabic-VariableFont_wght.ttf",
});

export interface CardFaceProps {
  card: ActionOutputCard;
  isReversed: boolean;
  isAudioLoading: boolean;
  isLoggedIn?: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
  onClickWord?: (word: string, context?: string) => void;
}

/** 包裹朗读/查词等交互控件：阻止 click 冒泡到卡片祖先，避免误触发。 */
export function NoBubble({ children }: { children: ReactNode }) {
  return <span onClick={(e) => e.stopPropagation()}>{children}</span>;
}

/** 正面（问题侧）：单词或反向时的释义聚合 + ipa + 朗读。 */
export function CardFrontFace({
  card,
  isReversed,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
}: CardFaceProps) {
  const text = getFrontText(card, isReversed);
  return (
    <VStack align="center" justify="center" gap={2}>
      <div className="text-center text-3xl font-bold whitespace-pre-line text-gray-900 md:text-4xl">
        {text}
      </div>
      {!isReversed && card.ipa && (
        <div className="text-center font-mono text-xl text-gray-500">
          {formatIpaDisplay(card.ipa)}
        </div>
      )}
      <NoBubble>
        <SpeakButtons
          text={text}
          playOrReplay={async (t) => onPlayText(t)}
          regenerate={async (t) => onPlayText(t, true)}
          isLoading={isAudioLoading}
          isLoggedIn={isLoggedIn}
          size={20}
        />
      </NoBubble>
    </VStack>
  );
}

/** 背面内容（答案侧）：正向显示完整释义/例句，反向显示单词+ipa。不含反向朗读按钮，由调用方按需追加。 */
export function CardBackFace({
  card,
  isReversed,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
  onClickWord,
}: CardFaceProps) {
  if (isReversed) {
    return (
      <VStack align="center" gap={1}>
        <span className="text-center text-3xl font-bold text-gray-900 md:text-4xl">
          {card.word}
        </span>
        {card.ipa && (
          <span className="text-center font-mono text-xl text-gray-500">
            {formatIpaDisplay(card.ipa)}
          </span>
        )}
      </VStack>
    );
  }

  return (
    <VStack align="stretch" gap={2} className="w-full max-w-lg">
      {card.meanings.map((m, idx) => (
        <div key={idx} className="flex flex-col gap-1 text-left">
          {m.partOfSpeech && (
            <span className="text-base font-medium text-primary-600">{m.partOfSpeech}</span>
          )}
          <div className="flex flex-col gap-1">
            <span className="text-xl text-gray-800 md:text-2xl">{m.definition}</span>
            {m.examples.map((e, exIdx) => (
              <div
                key={exIdx}
                className="flex flex-col gap-1 border-l-2 border-primary-400/40 pl-2"
              >
                <NoBubble>
                  <SpeakButtons
                    text={e.example}
                    playOrReplay={async (t) => onPlayText(t)}
                    regenerate={async (t) => onPlayText(t, true)}
                    isLoading={isAudioLoading}
                    isLoggedIn={isLoggedIn}
                    size={16}
                  />
                </NoBubble>
                <span className="text-base text-gray-500 italic md:text-lg">
                  <NoBubble>
                    <ClickableWords onClick={(w, c) => onClickWord?.(w, c)}>
                      {e.example}
                    </ClickableWords>
                  </NoBubble>
                  {e.translation && (
                    <span className="mt-0.5 block text-base text-gray-400 not-italic">
                      {e.translation}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </VStack>
  );
}

/** 反向模式下，答案侧（单词）的朗读按钮。 */
export function CardReversedSpeak({
  card,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
}: Omit<CardFaceProps, "isReversed" | "onClickWord">) {
  return (
    <NoBubble>
      <SpeakButtons
        text={getBackText(card, true)}
        playOrReplay={async (t) => onPlayText(t)}
        regenerate={async (t) => onPlayText(t, true)}
        isLoading={isAudioLoading}
        isLoggedIn={isLoggedIn}
        size={20}
      />
    </NoBubble>
  );
}
