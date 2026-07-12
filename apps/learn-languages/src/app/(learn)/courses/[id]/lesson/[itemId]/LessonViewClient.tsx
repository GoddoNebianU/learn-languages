"use client";

import { useState, useEffect } from "react";
import React from "react";
import { GraduationCap, Check } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/design-system/badge";
import { Button } from "@/design-system/button";
import { VStack, HStack } from "@/design-system/stack";
import { Spinner } from "@/design-system/spinner";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { Heading } from "@/design-system/heading";
import { Text } from "@/design-system/text";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { useAuthToast } from "@/hooks/useAuthToast";
import { DictionaryModal } from "./DictionaryModal";
import { ExerciseSection } from "./ExerciseSection";
import { CommentSection } from "../../CommentSection";
import { useTranslations } from "next-intl";
import { actionMarkLessonViewed, actionMarkLessonCompleted } from "@/modules/course/course-progress-action";
import { generateExercises } from "@/lib/exercise-generator";
import type { ActionOutputChapterItem } from "@/modules/course/course-action-dto";
import type { LessonContent } from "@/modules/course/course-content-schemas";
import { lessonContentSchema } from "@/modules/course/course-content-schemas";
import { getDictDefLang } from "@/shared/constants/dictionary";

const RTL_LANGUAGES = ["uyghur", "arabic", "hebrew", "persian", "urdu", "pashto", "kurdish", "sindhi"];

interface LessonViewClientProps {
  lesson: ActionOutputChapterItem;
  courseTitle: string;
  courseId: string;
  courseLanguage?: string;
  currentUserId?: string | null;
}

function parseLesson(content: LessonContent | null): LessonContent {
  if (!content) return {};
  const result = lessonContentSchema.safeParse(content);
  return result.success ? result.data : {};
}

function stripMarkdown(md: string): string {
  return md.replace(/[#*`>\-_~\[\]]/g, "").replace(/\|/g, " ").replace(/\n{2,}/g, ". ").trim();
}

function ClickableWords({ children, onClick }: { children: React.ReactNode; onClick: (word: string, context?: string) => void }) {
  if (typeof children === "string") {
    return (
      <>
        {children.split(/(\s+)/).map((part, i) => {
          if (!part.trim()) return <span key={i}>{part}</span>;
          const clean = part.replace(/[^\p{L}\p{N}'']/gu, "");
          if (!clean) return <span key={i}>{part}</span>;
          return (
            <span
              key={i}
              onClick={() => onClick(clean, children)}
              className="cursor-pointer rounded px-0.5 transition-colors hover:bg-primary-100 hover:text-primary-600"
            >
              {part}
            </span>
          );
        })}
      </>
    );
  }
  if (Array.isArray(children)) {
    return <>{React.Children.map(children, (c, i) => <ClickableWords key={i} onClick={onClick}>{c}</ClickableWords>)}</>;
  }
  if (React.isValidElement(children)) {
    const el = children as React.ReactElement<{ children?: React.ReactNode }>;
    if (el.props.children === undefined) return children;
    return React.cloneElement(el, {}, <ClickableWords onClick={onClick}>{el.props.children}</ClickableWords>);
  }
  return <>{children}</>;
}

export function LessonViewClient({ lesson, courseTitle, courseId, courseLanguage, currentUserId }: LessonViewClientProps) {
  const t = useTranslations("courses.lesson");
  const te = useTranslations("courses.lesson.exerciseQuestions");
  const { speak, playOrReplay, isLoading, setSpeed } = useAudioPlayer();
  const { handleError } = useAuthToast();
  const onTtsError = (err: unknown) => handleError(err, t("generatingAudio"));
  const isLoggedIn = !!currentUserId;
  const content = parseLesson(lesson.content);
  const isRTL = RTL_LANGUAGES.includes((courseLanguage || "").toLowerCase());
  const dir = isRTL ? "rtl" : "ltr";
  const ql = (courseLanguage || "").toLowerCase();
  const [dl, setDl] = useState("chinese");
  const [dictWord, setDictWord] = useState<string | null>(null);
  const [dictContext, setDictContext] = useState<string | undefined>(undefined);
  const [completed, setCompleted] = useState(false);
  const [markingDone, setMarkingDone] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only available post-mount
    setDl(getDictDefLang());
  }, []);

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    setSpeed(rate);
  };

  const generatedQuestions = generateExercises(
    content.vocabulary?.items ?? [],
    content.dialogue?.lines ?? [],
    content.exercises?.questions ?? [],
    {
      whatDoesItMean: (word: string) => te("whatDoesItMean", { word }),
      fillBlank: (example: string) => te("fillBlank", { example }),
      arrangeWords: te("arrangeWords"),
      translateToTarget: te("translateToTarget"),
    },
    lesson.id,
  );

  useEffect(() => {
    actionMarkLessonViewed(lesson.id).catch((error) => {
      console.warn("Failed to mark lesson as viewed", error);
    });
  }, [lesson.id]);

  const handleMarkComplete = async () => {
    setMarkingDone(true);
    const res = await actionMarkLessonCompleted(lesson.id);
    if (res.success) setCompleted(true);
    setMarkingDone(false);
  };
  const handleDictClick = (word: string, context?: string) => {
    setDictWord(word);
    setDictContext(context);
  };
  const markdownComponents = {
    p: ({ children }: { children?: React.ReactNode }) => <p><ClickableWords onClick={handleDictClick}>{children}</ClickableWords></p>,
    li: ({ children }: { children?: React.ReactNode }) => <li><ClickableWords onClick={handleDictClick}>{children}</ClickableWords></li>,
  };

  return (
    <div className="reading-content">
    <VStack gap={8} align="stretch">
      <div>
        <HStack justify="between" align="start" wrap>
          <div>
            <Heading level="h1" dir={dir}>{lesson.title}</Heading>
            <Text as="p" size="sm" tone="muted" className="mt-1">{courseTitle}</Text>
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
      </div>

      {/* Dialogue */}
      {content.dialogue && content.dialogue.lines.length > 0 && (
        <VStack gap={3} align="stretch">
          <HStack justify="between" align="center">
            <Heading level="h2" className="border-b border-gray-200 pb-2">{t("dialogue")}</Heading>
            <SpeakButtons text={content.dialogue.lines.map((l) => l.text).join(". ")} playOrReplay={playOrReplay} regenerate={speak} isLoading={isLoading} isLoggedIn={isLoggedIn} onError={onTtsError} />
          </HStack>
          {content.illustration?.dialogue?.path && (
            <div className="mx-auto max-w-xs">
              <Image
                src={content.illustration.dialogue.path}
                alt={content.illustration.dialogue.alt}
                width={512}
                height={512}
                loading="eager"
                className="h-auto w-full rounded-xl shadow-sm"
              />
            </div>
          )}
          <VStack gap={3} align="stretch">
            {content.dialogue.lines.map((line, i) => (
              <HStack key={i} gap={3} align="start">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-700">
                  {line.speaker.charAt(0).toUpperCase() || "?"}
                </div>
                <VStack gap={0.5} align="stretch" className="flex-1">
                  <HStack gap={2} align="center">
                    <Text size="xs" weight="semibold" className="text-gray-700">{line.speaker}</Text>
                    <SpeakButtons text={line.text} voice={line.gender} playOrReplay={playOrReplay} regenerate={speak} isLoading={isLoading} isLoggedIn={isLoggedIn} onError={onTtsError} />
                  </HStack>
                  <Text as="p" dir={dir}>{line.text}</Text>
                  {line.translation && <Text as="p" size="xs" className="italic text-gray-400">{line.translation}</Text>}
                </VStack>
              </HStack>
            ))}
          </VStack>
        </VStack>
      )}

      {/* Article */}
      {content.article && content.article.body.trim() && (
        <VStack gap={3} align="stretch">
          <HStack justify="between" align="center">
            <Heading level="h2" className="border-b border-gray-200 pb-2">{t("article")}</Heading>
            <SpeakButtons text={stripMarkdown(content.article.body)} voice={content.article.gender} playOrReplay={playOrReplay} regenerate={speak} isLoading={isLoading} isLoggedIn={isLoggedIn} onError={onTtsError} />
          </HStack>
          {content.illustration?.article?.path && (
            <div className="mx-auto max-w-xs">
              <Image
                src={content.illustration.article.path}
                alt={content.illustration.article.alt}
                width={512}
                height={512}
                className="h-auto w-full rounded-xl shadow-sm"
              />
            </div>
          )}
          <div dir={dir}>
            <MarkdownRenderer components={markdownComponents}>{content.article.body}</MarkdownRenderer>
          </div>
          {content.article.translation && content.article.translation.trim() && (
            <div className="rounded-lg bg-gray-50 p-4">
              <Text size="xs" weight="semibold" className="uppercase tracking-wide text-gray-400 mb-1">{t("translation")}</Text>
              <MarkdownRenderer className="prose-sm text-gray-600">{content.article.translation}</MarkdownRenderer>
            </div>
          )}
        </VStack>
      )}

      {/* Vocabulary */}
      {content.vocabulary && content.vocabulary.items.length > 0 && (
        <VStack gap={3} align="stretch">
          <HStack justify="between" align="center">
            <Heading level="h2" className="border-b border-gray-200 pb-2">{t("vocabulary")}</Heading>
            <Link
              href={`/memorize?course=${courseId}&chapter=${lesson.chapterId}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary-50 px-3 py-1.5 text-sm font-medium text-primary-700 transition-colors hover:bg-primary-100"
            >
              <GraduationCap size={16} />
              {t("study")}
            </Link>
          </HStack>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-base">
              <thead>
                <tr className="border-b-2 border-gray-200">
                  <th className="py-2 px-3 text-left font-semibold text-gray-700">{t("word")}</th>
                  <th className="py-2 px-3 text-left font-semibold text-gray-700">{t("pronunciation")}</th>
                  <th className="py-2 px-3 text-left font-semibold text-gray-700">{t("translation")}</th>
                  <th className="py-2 px-3 text-left font-semibold text-gray-700">{t("example")}</th>
                  <th className="py-2 px-3"></th>
                </tr>
              </thead>
              <tbody>
                {content.vocabulary.items.map((item, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="py-2 px-3 font-medium text-gray-900" dir={dir}>{item.word}</td>
                    <td className="py-2 px-3 text-gray-500">{item.pronunciation || "—"}</td>
                    <td className="py-2 px-3 text-gray-700">{item.translation}</td>
                    <td className="py-2 px-3 text-gray-500" dir={dir}>
                      {item.example || "—"}
                      {item.exampleTranslation && (
                        <div className="text-xs italic text-gray-400">{item.exampleTranslation}</div>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      <SpeakButtons text={item.word} playOrReplay={playOrReplay} regenerate={speak} isLoading={isLoading} isLoggedIn={isLoggedIn} onError={onTtsError} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </VStack>
      )}

      {/* Grammar */}
      {content.grammar && content.grammar.body.trim() && (
        <VStack gap={3} align="stretch">
          <HStack justify="between" align="center">
            <Heading level="h2" className="border-b border-gray-200 pb-2">{t("grammar")}</Heading>
            <SpeakButtons text={stripMarkdown(content.grammar.body)} playOrReplay={playOrReplay} regenerate={speak} isLoading={isLoading} isLoggedIn={isLoggedIn} onError={onTtsError} />
          </HStack>
          <MarkdownRenderer>{content.grammar.body}</MarkdownRenderer>
        </VStack>
      )}

      {/* Exercises */}
      {generatedQuestions.length > 0 && (
        <VStack gap={3} align="stretch">
          <Heading level="h2" className="border-b border-gray-200 pb-2">{t("exercises")}</Heading>
          <ExerciseSection questions={generatedQuestions} />
        </VStack>
      )}

      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Spinner size={14} /> {t("generatingAudio")}
        </div>
      )}

      <div className="flex justify-center pt-4">
        {completed ? (
          <Badge variant="success" className="gap-1 px-4 py-2 text-sm">
            <Check size={16} /> {t("completed")}
          </Badge>
        ) : (
          <Button variant="primary" loading={markingDone} onClick={handleMarkComplete} className="gap-2">
            <Check size={16} />
            {t("markComplete")}
          </Button>
        )}
      </div>

      <div className="border-t border-gray-200 pt-6 mt-4">
        <CommentSection courseId={courseId} chapterItemId={lesson.id} currentUserId={currentUserId} />
      </div>
    </VStack>

    {dictWord && (
      <DictionaryModal
        word={dictWord}
        queryLang={ql}
        defLang={dl}
        context={dictContext}
        onClose={() => { setDictWord(null); setDictContext(undefined); }}
      />
    )}
    </div>
  );
}
