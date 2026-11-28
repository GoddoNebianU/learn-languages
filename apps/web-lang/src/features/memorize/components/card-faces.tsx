/**
 * Card faces shared by single-card mode and the word wall.
 *
 * `memorizeFontClassName` replaces the Next `next/font/local` handle with the
 * app's preloaded Noto Naskh Arabic family (see `styles.css`).
 */
import type { ReactNode } from "react";

import { VStack } from "@goddonebianu/design-system/stack";

import { ClickableWords } from "@/components/ui/clickable-words";
import { SpeakButtons } from "@/components/ui/speak-buttons";
import type { Card } from "@/features/cards/types";
import { formatIpaDisplay } from "@/lib/ipa";

import { getBackText, getFrontText } from "../lib/card-text";

export const memorizeFontClassName = "[font-family:var(--font-ug-loaded)]";

export interface CardFaceProps {
  card: Card;
  isReversed: boolean;
  isAudioLoading: boolean;
  isLoggedIn?: boolean;
  onPlayText: (text: string, regenerate?: boolean) => void;
  onClickWord?: (word: string, context?: string) => void;
}

/** Wrap interactive controls so clicks don't bubble to the card. */
function NoBubble({ children }: { children: ReactNode }) {
  return <span onClick={(event) => event.stopPropagation()}>{children}</span>;
}

/** Front (question side): word or reversed definitions + IPA + TTS. */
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
          playOrReplay={(value) => Promise.resolve(onPlayText(value))}
          regenerate={(value) => Promise.resolve(onPlayText(value, true))}
          isLoading={isAudioLoading}
          isLoggedIn={isLoggedIn}
          size={20}
        />
      </NoBubble>
    </VStack>
  );
}

/**
 * Answer side: forward shows every meaning/example, reversed shows the word.
 * The reversed-speak button is appended by the caller.
 */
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
      {card.meanings.map((meaning, meaningIndex) => (
        <div key={meaningIndex} className="flex flex-col gap-1 text-left">
          {meaning.partOfSpeech && (
            <span className="text-base font-medium text-primary-600">{meaning.partOfSpeech}</span>
          )}
          <div className="flex flex-col gap-1">
            <span className="text-xl text-gray-800 md:text-2xl">{meaning.definition}</span>
            {meaning.examples.map((example, exampleIndex) => (
              <div
                key={exampleIndex}
                className="flex flex-col gap-1 border-l-2 border-primary-400/40 pl-2"
              >
                <NoBubble>
                  <SpeakButtons
                    text={example.example}
                    playOrReplay={(value) => Promise.resolve(onPlayText(value))}
                    regenerate={(value) => Promise.resolve(onPlayText(value, true))}
                    isLoading={isAudioLoading}
                    isLoggedIn={isLoggedIn}
                    size={16}
                  />
                </NoBubble>
                <span className="text-base text-gray-500 italic md:text-lg">
                  <NoBubble>
                    <ClickableWords onClick={(word, context) => onClickWord?.(word, context)}>
                      {example.example}
                    </ClickableWords>
                  </NoBubble>
                  {example.translation && (
                    <span className="mt-0.5 block text-base text-gray-400 not-italic">
                      {example.translation}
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

/** Reversed mode: speak button for the answer-side word. */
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
        playOrReplay={(value) => Promise.resolve(onPlayText(value))}
        regenerate={(value) => Promise.resolve(onPlayText(value, true))}
        isLoading={isAudioLoading}
        isLoggedIn={isLoggedIn}
        size={20}
      />
    </NoBubble>
  );
}
