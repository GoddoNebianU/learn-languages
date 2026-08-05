"use client";

import { useState, useRef } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Layers, Check, LayoutGrid, Square } from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { Segmented } from "@goddonebianu/design-system/segmented";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { HStack, VStack } from "@goddonebianu/design-system/stack";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { DEFAULT_TTS_VOICE } from "@/shared/constants/preferences";
import { useMemorizeCards } from "./useMemorizeCards";
import { SingleCardView } from "./SingleCardView";
import { WordWall } from "./word-wall/WordWall";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";

interface MemorizeProps {
  deckName: string;
  currentUserId?: string | null;
  deckId?: number;
  initialCards?: ActionOutputCard[];
}

type ViewMode = "single" | "wall";

/**
 * 记忆页面编排层。
 *
 * 拥有共享基础设施（卡片数据 hook、单一 TTS 播放器、加载/错误/空态守卫），
 * 通过顶部视图切换在「单卡复习」与「词墙」之间分发，二者复用同一播放器与卡片源。
 */
const Memorize: React.FC<MemorizeProps> = ({ deckId, deckName, currentUserId, initialCards }) => {
  const t = useTranslations("memorize.review");
  const router = useRouter();

  const controller = useMemorizeCards(deckId, initialCards);
  const { cards, currentIndex, isLoading, error, total, loaded, progress } = controller;
  const { speak, replay, reset, isLoading: isAudioLoading } = useAudioPlayer();
  const loadedTextRef = useRef<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("single");

  const clearAudio = () => {
    loadedTextRef.current = "";
    reset();
  };

  const playTTS = async (text: string, regenerate = false) => {
    if (isAudioLoading) return;

    if (!regenerate && loadedTextRef.current === text) {
      try {
        await replay();
        return;
      } catch (e) {
        console.debug("TTS replay failed, falling back to full synthesis", e);
      }
    }

    loadedTextRef.current = text;
    try {
      await speak(text, DEFAULT_TTS_VOICE, regenerate);
    } catch (e) {
      console.error("TTS playback failed", e);
    }
  };

  const regenerateLastAudio = () => {
    if (!loadedTextRef.current) return;
    playTTS(loadedTextRef.current, true);
  };

  if (isLoading) {
    return (
      <VStack align="center" gap={4} className="py-12">
        <Skeleton variant="circular" className="mb-4 h-12 w-12" />
        <p className="text-gray-600">{t("loadingProgress", { loaded, total })}</p>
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
        <Button variant="secondary" onClick={() => router.push("/decks")}>
          {t("backToDecks")}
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
        <h2 className="mb-2 text-2xl font-bold text-gray-800">{t("allDone")}</h2>
        <p className="mb-6 text-gray-600">{t("allDoneDesc")}</p>
        <Button variant="secondary" onClick={() => router.push("/decks")}>
          {t("backToDecks")}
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
              {t("progress", { current: currentIndex + 1, total: cards.length })}
            </span>
          )}
          <Segmented<"single" | "wall">
            size="lg"
            options={[
              { value: "single", label: t("singleMode"), icon: <Square className="h-5 w-5" /> },
              { value: "wall", label: t("wallMode"), icon: <LayoutGrid className="h-5 w-5" /> },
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
          onPlayText={playTTS}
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
          onPlayText={playTTS}
        />
      )}
    </>
  );
};

export { Memorize };
