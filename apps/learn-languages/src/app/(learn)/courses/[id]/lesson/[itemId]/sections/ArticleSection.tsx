"use client";

import { Fragment } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { Text } from "@goddonebianu/design-system/text";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { ClickableWords } from "@/components/ui/ClickableWords";
import { ArticleAudioBar } from "./ArticleAudioBar";
import type { TextDir, WordClickHandler, TtsControls } from "../types";

interface ArticleSectionProps {
  paragraphs: string[][];
  translation?: string;
  gender: "male" | "female";
  illustration?: { path: string; alt: string };
  dir: TextDir;
  onWordClick: WordClickHandler;
  tts: TtsControls;
}

export function ArticleSection({
  paragraphs,
  translation,
  gender,
  illustration,
  dir,
  onWordClick,
  tts,
}: ArticleSectionProps) {
  const t = useTranslations("courses.lesson");
  const fullText = paragraphs.flat().join(" ");

  return (
    <VStack gap={4} align="stretch">
      <HStack justify="end" align="center">
        <SpeakButtons
          text={fullText}
          voice={gender}
          playOrReplay={tts.playOrReplay}
          regenerate={tts.speak}
          isLoading={tts.isLoading}
          isLoggedIn={tts.isLoggedIn}
          onError={tts.onTtsError}
        />
      </HStack>

      <ArticleAudioBar tts={tts} />

      {illustration?.path && (
        <div className="mx-auto max-w-xs">
          <Image
            src={illustration.path}
            alt={illustration.alt}
            width={512}
            height={512}
            className="h-auto w-full rounded-xl shadow-sm"
          />
        </div>
      )}

      <div dir={dir} className="space-y-4">
        {paragraphs.map((paragraph, i) => (
          <p key={i} className="text-xl">
            {paragraph.map((sentence, j) => (
              <Fragment key={j}>
                {j > 0 && " "}
                <span className="rounded box-decoration-clone transition-colors hover:bg-amber-50">
                  <ClickableWords onClick={onWordClick}>{sentence}</ClickableWords>
                </span>
              </Fragment>
            ))}
          </p>
        ))}
      </div>

      {translation && translation.trim() && (
        <div className="rounded-lg bg-gray-50 p-4">
          <Text size="xs" weight="semibold" className="mb-1 tracking-wide text-gray-400 uppercase">
            {t("translation")}
          </Text>
          <MarkdownRenderer className="text-gray-600">{translation}</MarkdownRenderer>
        </div>
      )}
    </VStack>
  );
}
