"use client";

import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import type { TtsControls } from "../types";

interface GrammarSectionProps {
  body: string;
  tts: TtsControls;
}

function stripMarkdown(md: string): string {
  return md
    .replace(/[#*`>\-_~\[\]]/g, "")
    .replace(/\|/g, " ")
    .replace(/\n{2,}/g, ". ")
    .trim();
}

export function GrammarSection({ body, tts }: GrammarSectionProps) {
  return (
    <VStack gap={4} align="stretch">
      <HStack justify="end" align="center">
        <SpeakButtons
          text={stripMarkdown(body)}
          playOrReplay={tts.playOrReplay}
          regenerate={tts.speak}
          isLoading={tts.isLoading}
          isLoggedIn={tts.isLoggedIn}
          onError={tts.onTtsError}
        />
      </HStack>
      <MarkdownRenderer>{body}</MarkdownRenderer>
    </VStack>
  );
}
