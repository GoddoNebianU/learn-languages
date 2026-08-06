"use client";

import { Fragment } from "react";
import Image from "next/image";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { Text } from "@goddonebianu/design-system/text";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { ClickableWords } from "@/components/ui/ClickableWords";
import type { DialogueLine } from "@/modules/course/course-content-schemas";
import type { TextDir, WordClickHandler, TtsControls } from "../types";

interface DialogueSectionProps {
  lines: DialogueLine[];
  illustration?: { path: string; alt: string };
  dir: TextDir;
  onWordClick: WordClickHandler;
  tts: TtsControls;
}

export function DialogueSection({
  lines,
  illustration,
  dir,
  onWordClick,
  tts,
}: DialogueSectionProps) {
  const fullDialogueText = lines.flatMap((l) => l.sentences).join(" ");

  return (
    <VStack gap={4} align="stretch">
      <HStack justify="end" align="center">
        <SpeakButtons
          text={fullDialogueText}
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
            loading="eager"
            className="h-auto w-full rounded-xl shadow-sm"
          />
        </div>
      )}

      <VStack gap={4} align="stretch">
        {lines.map((line, i) => (
          <HStack key={i} gap={3} align="start">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-100 text-sm font-semibold text-primary-700">
              {line.speaker.charAt(0).toUpperCase() || "?"}
            </div>
            <VStack gap={1} align="stretch" className="flex-1">
              <HStack gap={2} align="center">
                <Text size="sm" weight="semibold" className="text-gray-700">
                  {line.speaker}
                </Text>
                <SpeakButtons
                  text={line.sentences.join(" ")}
                  voice={line.gender}
                  playOrReplay={tts.playOrReplay}
                  regenerate={tts.speak}
                  isLoading={tts.isLoading}
                  isLoggedIn={tts.isLoggedIn}
                  onError={tts.onTtsError}
                />
              </HStack>
              <Text as="p" dir={dir} className="text-xl">
                {line.sentences.map((sentence, j) => (
                  <Fragment key={j}>
                    {j > 0 && " "}
                    <span className="rounded box-decoration-clone transition-colors hover:bg-amber-50">
                      <ClickableWords onClick={onWordClick}>{sentence}</ClickableWords>
                    </span>
                  </Fragment>
                ))}
              </Text>
              {line.translation && (
                <Text as="p" size="md" className="text-gray-400 italic">
                  {line.translation}
                </Text>
              )}
            </VStack>
          </HStack>
        ))}
      </VStack>
    </VStack>
  );
}
