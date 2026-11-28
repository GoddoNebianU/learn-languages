/**
 * Single flashcard — front / revealed answer, dictation and card-mode variants.
 */
import { Card as DesignCard } from "@goddonebianu/design-system/card";
import { VStack } from "@goddonebianu/design-system/stack";

import { SpeakButtons } from "@/components/ui/speak-buttons";
import type { Card } from "@/features/cards/types";
import { useDictionaryLookup } from "@/hooks/use-dictionary-lookup";
import { formatIpaDisplay } from "@/lib/ipa";

import { getFrontText } from "../lib/card-text";
import {
  CardBackFace,
  CardFrontFace,
  CardReversedSpeak,
  memorizeFontClassName,
} from "./card-faces";

interface MemorizeCardProps {
  card: Card;
  showAnswer: boolean;
  isReversed: boolean;
  isDictation: boolean;
  isCardMode: boolean;
  isAudioLoading: boolean;
  isLoggedIn?: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
}

export function MemorizeCard({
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
  const reveal = showAnswer || isCardMode;
  const { onWordClick, dictionaryModal } = useDictionaryLookup(card.queryLang);

  return (
    <>
      <DesignCard
        variant="bordered"
        className={`mb-6 flex h-auto min-h-[30dvh] flex-col ${memorizeFontClassName}`}
      >
        <div className="flex-1 overflow-visible">
          {isDictation ? (
            <>
              <VStack align="center" justify="center" gap={4} className="min-h-[12dvh] p-10">
                {card.ipa && (
                  <div className="text-center font-mono text-3xl text-gray-700">
                    {formatIpaDisplay(card.ipa)}
                  </div>
                )}
                <SpeakButtons
                  text={displayFront}
                  playOrReplay={(value) => Promise.resolve(onPlayText(value))}
                  regenerate={(value) => Promise.resolve(onPlayText(value, true))}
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
                    gap={2}
                    className="min-h-[12dvh] rounded-b-xl bg-gray-50 p-10"
                  >
                    <div className="text-center text-3xl font-bold whitespace-pre-line text-gray-900 md:text-4xl">
                      {displayFront}
                    </div>
                    <CardBackFace
                      card={card}
                      isReversed={isReversed}
                      isAudioLoading={isAudioLoading}
                      isLoggedIn={isLoggedIn}
                      onPlayText={onPlayText}
                      onClickWord={onWordClick}
                    />
                  </VStack>
                </>
              )}
            </>
          ) : (
            <>
              <VStack align="center" justify="center" className="min-h-[12dvh] p-10">
                <CardFrontFace
                  card={card}
                  isReversed={isReversed}
                  isAudioLoading={isAudioLoading}
                  isLoggedIn={isLoggedIn}
                  onPlayText={onPlayText}
                />
              </VStack>

              {reveal && (
                <>
                  <div className="border-t border-gray-200" />
                  <VStack
                    align="center"
                    justify="center"
                    gap={2}
                    className="min-h-[12dvh] rounded-b-xl bg-gray-50 p-10"
                  >
                    <CardBackFace
                      card={card}
                      isReversed={isReversed}
                      isAudioLoading={isAudioLoading}
                      isLoggedIn={isLoggedIn}
                      onPlayText={onPlayText}
                      onClickWord={onWordClick}
                    />
                    {isReversed && (
                      <CardReversedSpeak
                        card={card}
                        isAudioLoading={isAudioLoading}
                        isLoggedIn={isLoggedIn}
                        onPlayText={onPlayText}
                      />
                    )}
                  </VStack>
                </>
              )}
            </>
          )}
        </div>
      </DesignCard>
      {dictionaryModal}
    </>
  );
}
