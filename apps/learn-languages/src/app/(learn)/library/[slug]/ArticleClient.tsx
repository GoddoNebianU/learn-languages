"use client";

import { useState } from "react";
import Image from "next/image";
import { Play, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { Heading } from "@goddonebianu/design-system/heading";
import { Text } from "@goddonebianu/design-system/text";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { ClickableWords } from "@/components/ui/ClickableWords";
import { useSequentialAudioPlayer } from "@/hooks/useSequentialAudioPlayer";
import { useAuthToast } from "@/hooks/useAuthToast";
import { useDictionaryLookup } from "@/hooks/useDictionaryLookup";
import type { ArticleDetail } from "@/modules/library/article-schema";
import type { TtsVoice } from "@/shared/constants/preferences";

const RTL_LANGUAGES = [
  "uyghur",
  "arabic",
  "hebrew",
  "persian",
  "urdu",
  "pashto",
  "kurdish",
  "sindhi",
];

interface ArticleClientProps {
  article: ArticleDetail;
  isLoggedIn: boolean;
}

export function ArticleClient({ article, isLoggedIn }: ArticleClientProps) {
  const t = useTranslations("library");
  const {
    isPlaying,
    isLoading,
    playAll,
    playSingle,
    regenerate,
    stopAll,
    setSpeed,
    currentIndex,
    sequentialActive,
  } = useSequentialAudioPlayer();
  const { handleError } = useAuthToast();
  const onTtsError = (err: unknown) => handleError(err, t("generatingAudio"));

  const isRTL = RTL_LANGUAGES.includes(article.language.toLowerCase());
  const dir = isRTL ? "rtl" : "ltr";
  const queryLang = article.language.toLowerCase();
  const { onWordClick, dictionaryModal } = useDictionaryLookup(queryLang);

  const [playbackRate, setPlaybackRate] = useState(1);
  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    setSpeed(rate);
  };

  const voice: TtsVoice = article.gender;
  const fullTextActive = sequentialActive;

  const handleToggleFullText = () => {
    if (fullTextActive) {
      stopAll();
      return;
    }
    void playAll(article.paragraphs.map((p) => ({ text: p, voice })));
  };

  return (
    <VStack gap={6} align="stretch">
      {/* Header */}
      <VStack gap={3} align="stretch">
        <HStack justify="between" align="start" wrap>
          <div>
            <Heading level="h1" dir={dir}>
              {article.title}
            </Heading>
            <HStack gap={2} align="center" wrap className="mt-2">
              <Badge variant="info">{article.language}</Badge>
              {article.topic && <Badge variant="neutral">{article.topic}</Badge>}
              <Badge variant="neutral">
                {t("paragraphs", { count: article.paragraphs.length })}
              </Badge>
            </HStack>
          </div>
          <HStack gap={1} align="center" className="shrink-0">
            {[0.5, 0.75, 1, 1.25, 1.5].map((rate) => (
              <button
                key={rate}
                onClick={() => handleSpeedChange(rate)}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                  playbackRate === rate
                    ? "bg-primary-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {rate}×
              </button>
            ))}
          </HStack>
        </HStack>

        {article.illustration && (
          <div className="mx-auto max-w-sm">
            <Image
              src={article.illustration.path}
              alt={article.illustration.alt}
              width={512}
              height={512}
              className="h-auto w-full rounded-xl shadow-sm"
            />
          </div>
        )}

        <Button
          variant="default"
          onClick={handleToggleFullText}
          loading={isLoading && !fullTextActive}
          className="gap-2"
        >
          {fullTextActive ? <Square size={16} /> : <Play size={16} />}
          {t("readFull")}
        </Button>
      </VStack>

      {/* Paragraphs */}
      <div dir={dir}>
        <VStack gap={4} align="stretch">
          {article.paragraphs.map((para, i) => {
            const isActive = currentIndex === i;
            return (
              <div
                key={i}
                className={`rounded-lg p-3 transition-colors ${
                  isActive ? "bg-primary-50 ring-1 ring-primary-200" : "bg-transparent"
                }`}
              >
                <HStack justify="between" align="start" gap={3}>
                  <Text as="p" className="flex-1 leading-relaxed">
                    <ClickableWords onClick={onWordClick}>{para}</ClickableWords>
                  </Text>
                  <SpeakButtons
                    text={para}
                    voice={voice}
                    playOrReplay={playSingle}
                    regenerate={regenerate}
                    isLoading={isLoading}
                    isLoggedIn={isLoggedIn}
                    onError={onTtsError}
                  />
                </HStack>
              </div>
            );
          })}
        </VStack>
      </div>

      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Spinner size={14} aria-label={t("generatingAudio")} /> {t("generatingAudio")}
        </div>
      )}

      {dictionaryModal}
    </VStack>
  );
}
