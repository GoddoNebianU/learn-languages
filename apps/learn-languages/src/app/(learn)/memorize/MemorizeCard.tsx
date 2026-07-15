"use client";

import { useEffect, useState } from "react";
import localFont from "next/font/local";
import { VStack } from "@/design-system/stack";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { ClickableWords } from "@/components/ui/ClickableWords";
import { DictionaryModal } from "@/components/ui/DictionaryModal";
import { getDictDefLang } from "@/shared/constants/dictionary";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";

const myFont = localFont({
  src: "../../../../public/fonts/NotoNaskhArabic-VariableFont_wght.ttf",
});

function getFrontText(card: ActionOutputCard, isReversed: boolean): string {
  if (isReversed) {
    return card.meanings
      .map((m) => (m.partOfSpeech ? `${m.partOfSpeech}: ${m.definition}` : m.definition))
      .join("; ");
  }
  return card.word;
}

function getBackText(card: ActionOutputCard, isReversed: boolean): string {
  if (isReversed) {
    return card.word;
  }
  return card.meanings
    .flatMap((m) => m.examples.map((e) => e.example))
    .filter(Boolean)
    .join(" ");
}

function getBackContent(
  card: ActionOutputCard,
  isReversed: boolean,
  isAudioLoading: boolean,
  isLoggedIn: boolean | undefined,
  onPlayText: (text: string, regenerate?: boolean) => void,
  onClickWord: (word: string, context?: string) => void,
): React.ReactNode {
  if (isReversed) {
    return (
      <VStack align="center" gap={1}>
        <span className="text-center text-xl text-gray-900 md:text-2xl">{card.word}</span>
        {card.ipa && (
          <span className="text-center font-mono text-lg text-gray-500">[{card.ipa}]</span>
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
                  <ClickableWords onClick={onClickWord}>{e.example}</ClickableWords>
                  {e.translation && (
                    <span className="mt-0.5 block not-italic text-gray-400">
                      {e.translation}
                    </span>
                  )}
                </span>
                <SpeakButtons
                  text={e.example}
                  playOrReplay={async (text) => onPlayText(text)}
                  regenerate={async (text) => onPlayText(text, true)}
                  isLoading={isAudioLoading}
                  isLoggedIn={isLoggedIn}
                  size={14}
                  className="shrink-0"
                />
              </span>
            ))}
          </div>
        </div>
      ))}
    </VStack>
  );
}

interface MemorizeCardProps {
  card: ActionOutputCard;
  showAnswer: boolean;
  isReversed: boolean;
  isDictation: boolean;
  isCardMode: boolean;
  isAudioLoading: boolean;
  isLoggedIn?: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
}

function MemorizeCard({
  card,
  showAnswer,
  isReversed,
  isDictation,
  isCardMode,
  isAudioLoading,
  isLoggedIn,
  onPlayText,
}: MemorizeCardProps) {
  const displayFront = getFrontText(card, isReversed);
  const backText = getBackText(card, isReversed);
  const reveal = showAnswer || isCardMode;
  const handlePlay = async (text: string) => onPlayText(text);
  const handleRegenerate = async (text: string) => onPlayText(text, true);
  const [dl, setDl] = useState("chinese");
  const [dictWord, setDictWord] = useState<string | null>(null);
  const [dictContext, setDictContext] = useState<string | undefined>(undefined);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDl(getDictDefLang());
  }, []);

  const handleDictClick = (word: string, context?: string) => {
    setDictWord(word);
    setDictContext(context);
  };

  return (
    <>
    <div
      className={`mb-6 flex min-h-[30dvh] h-auto flex-col rounded-xl border border-gray-200 bg-white shadow-sm ${myFont.className}`}
    >
      <div className="flex-1 overflow-visible">
        {isDictation ? (
          <>
            <VStack align="center" justify="center" gap={4} className="min-h-[12dvh] p-8">
              {card.ipa && (
                <div className="text-center font-mono text-2xl text-gray-700">[{card.ipa}]</div>
              )}
              <SpeakButtons
                text={displayFront}
                playOrReplay={handlePlay}
                regenerate={handleRegenerate}
                isLoading={isAudioLoading}
                size={20}
              />
            </VStack>

            {reveal && (
              <>
                <div className="border-t border-gray-200" />
                <VStack
                  align="center"
                  justify="center"
                  className="min-h-[12dvh] rounded-b-xl bg-gray-50 p-8"
                >
                  <div className="text-center text-xl whitespace-pre-line text-gray-900 md:text-2xl">
                    {displayFront}
                  </div>
                  {getBackContent(card, isReversed, isAudioLoading, isLoggedIn, onPlayText, handleDictClick)}
                </VStack>
              </>
            )}
          </>
        ) : (
          <>
            <VStack align="center" justify="center" className="min-h-[12dvh] p-8" gap={2}>
              <div className="text-center text-xl whitespace-pre-line text-gray-900 md:text-2xl">
                {displayFront}
              </div>
              {!isReversed && card.ipa && (
                <div className="text-center font-mono text-lg text-gray-500">[{card.ipa}]</div>
              )}
              <SpeakButtons
                text={displayFront}
                playOrReplay={handlePlay}
                regenerate={handleRegenerate}
                isLoading={isAudioLoading}
                isLoggedIn={isLoggedIn}
                size={20}
              />
            </VStack>

            {reveal && (
              <>
                <div className="border-t border-gray-200" />
                <VStack
                  align="center"
                  justify="center"
                  className="min-h-[12dvh] rounded-b-xl bg-gray-50 p-8"
                >
                  {getBackContent(card, isReversed, isAudioLoading, isLoggedIn, onPlayText, handleDictClick)}
                  {isReversed && (
                    <SpeakButtons
                      text={backText}
                      playOrReplay={handlePlay}
                      regenerate={handleRegenerate}
                      isLoading={isAudioLoading}
                      isLoggedIn={isLoggedIn}
                      size={20}
                    />
                  )}
                </VStack>
              </>
            )}
          </>
        )}
      </div>
    </div>
    {dictWord && (
      <DictionaryModal
        word={dictWord}
        queryLang={card.queryLang}
        defLang={dl}
        context={dictContext}
        onClose={() => {
          setDictWord(null);
          setDictContext(undefined);
        }}
      />
    )}
    </>
  );
}

export { MemorizeCard };
