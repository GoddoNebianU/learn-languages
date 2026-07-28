"use client";

import React from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { Text } from "@goddonebianu/design-system/text";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { ClickableWords } from "@/components/ui/ClickableWords";
import type { TextDir, WordClickHandler, TtsControls } from "../types";

interface ArticleSectionProps {
  body: string;
  translation?: string;
  gender: "male" | "female";
  illustration?: { path: string; alt: string };
  dir: TextDir;
  onWordClick: WordClickHandler;
  tts: TtsControls;
}

function stripMarkdown(md: string): string {
  return md
    .replace(/[#*`>\-_~\[\]]/g, "")
    .replace(/\|/g, " ")
    .replace(/\n{2,}/g, ". ")
    .trim();
}

export function ArticleSection({
  body,
  translation,
  gender,
  illustration,
  dir,
  onWordClick,
  tts,
}: ArticleSectionProps) {
  const t = useTranslations("courses.lesson");
  const markdownComponents = {
    p: ({ children }: { children?: React.ReactNode }) => (
      <p>
        <ClickableWords onClick={onWordClick}>{children}</ClickableWords>
      </p>
    ),
    li: ({ children }: { children?: React.ReactNode }) => (
      <li>
        <ClickableWords onClick={onWordClick}>{children}</ClickableWords>
      </li>
    ),
  };

  return (
    <VStack gap={4} align="stretch">
      <HStack justify="end" align="center">
        <SpeakButtons
          text={stripMarkdown(body)}
          voice={gender}
          playOrReplay={tts.playOrReplay}
          regenerate={tts.speak}
          isLoading={tts.isLoading}
          isLoggedIn={tts.isLoggedIn}
          onError={tts.onTtsError}
        />
      </HStack>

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

      <div dir={dir}>
        <MarkdownRenderer components={markdownComponents}>{body}</MarkdownRenderer>
      </div>

      {translation && translation.trim() && (
        <div className="rounded-lg bg-gray-50 p-4">
          <Text size="xs" weight="semibold" className="mb-1 tracking-wide text-gray-400 uppercase">
            {t("translation")}
          </Text>
          <MarkdownRenderer className="prose-sm text-gray-600">{translation}</MarkdownRenderer>
        </div>
      )}
    </VStack>
  );
}
