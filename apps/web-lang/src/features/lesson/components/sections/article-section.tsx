import { Fragment } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { Text } from "@goddonebianu/design-system/text";

import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
import { SpeakButtons } from "@/components/ui/speak-buttons";
import { ClickableWords } from "@/components/ui/clickable-words";
import { ArticleAudioBar } from "@/features/lesson/components/article-audio-bar";
import type { TextDir, TtsControls, WordClickHandler } from "@/features/lesson/types";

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
  const { t } = useTranslation();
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
          <img
            src={illustration.path}
            alt={illustration.alt}
            width={512}
            height={512}
            className="h-auto w-full rounded-xl shadow-sm"
          />
        </div>
      )}

      <div dir={dir} className="space-y-4">
        {paragraphs.map((paragraph, paragraphIndex) => (
          <p key={paragraphIndex} className="text-xl">
            {paragraph.map((sentence, sentenceIndex) => (
              <Fragment key={sentenceIndex}>
                {sentenceIndex > 0 && " "}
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
            {t("courses.lesson.translation")}
          </Text>
          <MarkdownRenderer className="text-gray-600">{translation}</MarkdownRenderer>
        </div>
      )}
    </VStack>
  );
}
