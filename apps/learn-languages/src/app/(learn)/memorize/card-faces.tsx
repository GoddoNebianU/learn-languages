"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { VStack } from "@/design-system/stack";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { ClickableWords } from "@/components/ui/ClickableWords";
import { DictionaryModal } from "@/components/ui/DictionaryModal";
import { getDictDefLang } from "@/shared/constants/dictionary";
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

/** 包裹朗读/查词等交互控件：标记 data-no-drag，词墙拖动时跳过；click 冒泡也无副作用。 */
export function NoBubble({ children }: { children: ReactNode }) {
  return (
    <span data-no-drag onClick={(e) => e.stopPropagation()}>
      {children}
    </span>
  );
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
      <div className="whitespace-pre-line text-center text-xl text-gray-900 md:text-2xl">{text}</div>
      {!isReversed && card.ipa && (
        <div className="text-center font-mono text-lg text-gray-500">{formatIpaDisplay(card.ipa)}</div>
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
        <span className="text-center text-xl text-gray-900 md:text-2xl">{card.word}</span>
        {card.ipa && (
          <span className="text-center font-mono text-lg text-gray-500">{formatIpaDisplay(card.ipa)}</span>
        )}
      </VStack>
    );
  }

  return (
    <VStack align="stretch" gap={2} className="w-full max-w-lg">
      {card.meanings.map((m, idx) => (
        <div key={idx} className="flex gap-3 text-left">
          {m.partOfSpeech && (
            <span className="min-w-[60px] shrink-0 text-sm font-medium text-primary-600">
              {m.partOfSpeech}
            </span>
          )}
          <div className="flex flex-col gap-1">
            <span className="text-gray-800">{m.definition}</span>
            {m.examples.map((e, exIdx) => (
              <span
                key={exIdx}
                className="flex items-start gap-1 border-l-2 border-primary-400/40 pl-2 text-sm italic text-gray-500"
              >
                <span className="flex-1">
                  <NoBubble>
                    <ClickableWords onClick={(w, c) => onClickWord?.(w, c)}>
                      {e.example}
                    </ClickableWords>
                  </NoBubble>
                  {e.translation && (
                    <span className="mt-0.5 block not-italic text-gray-400">{e.translation}</span>
                  )}
                </span>
                <NoBubble>
                  <SpeakButtons
                    text={e.example}
                    playOrReplay={async (t) => onPlayText(t)}
                    regenerate={async (t) => onPlayText(t, true)}
                    isLoading={isAudioLoading}
                    isLoggedIn={isLoggedIn}
                    size={14}
                    className="shrink-0"
                  />
                </NoBubble>
              </span>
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

/** 点击单词查词典的统一逻辑：返回触发函数 + 模态框元素。 */
export function useDictionaryLookup(queryLang: string) {
  const [dl, setDl] = useState("chinese");
  const [dictWord, setDictWord] = useState<string | null>(null);
  const [dictContext, setDictContext] = useState<string | undefined>(undefined);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDl(getDictDefLang());
  }, []);

  const onClickWord = (word: string, context?: string) => {
    setDictWord(word);
    setDictContext(context);
  };

  const modal =
    dictWord ? (
      <DictionaryModal
        word={dictWord}
        queryLang={queryLang}
        defLang={dl}
        context={dictContext}
        onClose={() => {
          setDictWord(null);
          setDictContext(undefined);
        }}
      />
    ) : null;

  return { onClickWord, modal };
}
