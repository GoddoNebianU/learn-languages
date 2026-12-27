/**
 * Memorize page orchestrator.
 *
 * Owns the shared infrastructure (card queue hook, one TTS player,
 * loading/error/empty guards) and dispatches between single-card review and
 * the word wall; both reuse the same player and card source.
 */
import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { t } from "@/lib/i18n";
import { Check, Layers, LayoutGrid, Square } from "lucide-react";

import { Button } from "@/ui/button";
import { Segmented } from "@/ui/segmented";
import { Skeleton } from "@/ui/skeleton";
import { HStack, VStack } from "@/ui/stack";

import type { Card as CardData } from "@/features/cards/types";
import { useAudioPlayer } from "@/hooks/use-audio-player";

import { useMemorizeCards } from "../hooks/use-memorize-cards";
import { SingleCardView } from "./single-card-view";
import { WordWall } from "./word-wall/word-wall";

interface MemorizeProps {
  deckName: string;
  currentUserId?: string | null;
  deckId?: number;
  initialCards?: CardData[];
}

type ViewMode = "single" | "wall";

export function Memorize({ deckId, deckName, currentUserId, initialCards }: MemorizeProps) {
  const navigate = useNavigate();

  const controller = useMemorizeCards(deckId, initialCards);
  const { cards, currentIndex, isLoading, error, total, loaded, progress } = controller;
  const { speak, playOrReplay, reset, isLoading: isAudioLoading } = useAudioPlayer();
  const loadedTextRef = useRef("");
  const [viewMode, setViewMode] = useState<ViewMode>("single");

  const clearAudio = () => {
    loadedTextRef.current = "";
    reset();
  };

  const playTTS = async (text: string, regenerate = false) => {
    if (isAudioLoading) return;

    try {
      await (regenerate ? speak : playOrReplay)(text);
      loadedTextRef.current = text;
    } catch (error) {
      console.error("TTS playback failed", error);
    }
  };

  const regenerateLastAudio = () => {
    if (!loadedTextRef.current) return;
    void playTTS(loadedTextRef.current, true);
  };

  if (isLoading) {
    return (
      <VStack align="center" gap={4} className="py-12">
        <Skeleton variant="circular" className="mb-4 h-12 w-12" />
        <p className="text-gray-600">{t("memorize.review.loadingProgress", { loaded, total })}</p>
        <div className="h-2 w-64 overflow-hidden rounded-full bg-primary-200">
          <div
            className="h-full rounded-full bg-primary-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </VStack>
    );
  }

  if (error) {
    return (
      <VStack align="center" className="py-12">
        <div className="mb-4 max-w-md rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-600">
          {error}
        </div>
        <Button variant="secondary" onClick={() => void navigate({ to: "/decks" })}>
          {t("memorize.review.backToDecks")}
        </Button>
      </VStack>
    );
  }

  if (cards.length === 0) {
    return (
      <VStack align="center" className="py-12">
        <div className="mb-4 text-green-500">
          <Check className="mx-auto h-16 w-16" />
        </div>
        <h2 className="mb-2 text-2xl font-bold text-gray-800">{t("memorize.review.allDone")}</h2>
        <p className="mb-6 text-gray-600">{t("memorize.review.allDoneDesc")}</p>
        <Button variant="secondary" onClick={() => void navigate({ to: "/decks" })}>
          {t("memorize.review.backToDecks")}
        </Button>
      </VStack>
    );
  }

  return (
    <>
      <HStack justify="between" className="mb-6">
        <HStack gap={2} className="text-gray-600">
          <Layers className="h-5 w-5" />
          <span className="text-lg font-medium">{deckName}</span>
        </HStack>
        <HStack gap={3}>
          {viewMode === "single" && (
            <span className="text-sm text-gray-500">
              {t("memorize.review.progress", {
                current: currentIndex + 1,
                total: cards.length,
              })}
            </span>
          )}
          <Segmented<ViewMode>
            size="lg"
            options={[
              {
                value: "single",
                label: t("memorize.review.singleMode"),
                icon: <Square className="h-5 w-5" />,
              },
              {
                value: "wall",
                label: t("memorize.review.wallMode"),
                icon: <LayoutGrid className="h-5 w-5" />,
              },
            ]}
            value={viewMode}
            onChange={(mode) => {
              setViewMode(mode);
              if (mode === "wall") clearAudio();
            }}
          />
        </HStack>
      </HStack>

      {viewMode === "single" ? (
        <SingleCardView
          controller={controller}
          isAudioLoading={isAudioLoading}
          isLoggedIn={!!currentUserId}
          onPlayText={(text, regenerate) => void playTTS(text, regenerate)}
          onClearAudio={clearAudio}
          onRegenerateLastAudio={regenerateLastAudio}
        />
      ) : (
        <WordWall
          cards={cards}
          isReversed={controller.isReversed}
          onToggleReverse={() => controller.setIsReversed(!controller.isReversed)}
          isAudioLoading={isAudioLoading}
          isLoggedIn={!!currentUserId}
          onPlayText={(text, regenerate) => void playTTS(text, regenerate)}
        />
      )}
    </>
  );
}
