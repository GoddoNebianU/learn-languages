import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Heading } from "@goddonebianu/design-system/heading";
import { Text } from "@goddonebianu/design-system/text";
import { HStack, VStack } from "@goddonebianu/design-system/stack";

import { useAudioPlayer } from "@/hooks/use-audio-player";
import { useAuthToast } from "@/lib/use-auth-toast";
import { useLessonWordExplorer } from "@/features/lesson/hooks/use-lesson-word-explorer";
import { useLessonProgress } from "@/features/lesson/hooks/use-lesson-progress";
import { generateExercises } from "@/features/lesson/lib/exercise-generator";
import { LessonActionBar } from "@/features/lesson/components/lesson-action-bar";
import { LessonDotsNav } from "@/features/lesson/components/lesson-dots-nav";
import { LessonReviewSection } from "@/features/lesson/components/lesson-review-section";
import { SectionShell } from "@/features/lesson/components/section-shell";
import { ArticleSection } from "@/features/lesson/components/sections/article-section";
import { DialogueSection } from "@/features/lesson/components/sections/dialogue-section";
import { ExerciseSection } from "@/features/lesson/components/sections/exercise-section";
import { GrammarSection } from "@/features/lesson/components/sections/grammar-section";
import { VocabularySection } from "@/features/lesson/components/sections/vocabulary-section";
import {
  LESSON_SPEED_OPTIONS,
  RTL_LANGUAGES,
  SECTION_ORDER,
  type LessonItem,
  type SectionMeta,
  type TabId,
  type TextDir,
  type TtsControls,
} from "@/features/lesson/types";

interface LessonViewProps {
  lesson: LessonItem;
  courseTitle: string;
  courseId: string;
  courseLanguage?: string;
  currentUserId: string | null;
}

export function LessonView({
  lesson,
  courseTitle,
  courseId,
  courseLanguage,
  currentUserId,
}: LessonViewProps) {
  const { t } = useTranslation();
  const {
    speak,
    playOrReplay,
    isLoading,
    setSpeed,
    speed,
    isPlaying,
    hasAudio,
    currentTime,
    duration,
    seek,
    togglePlayPause,
  } = useAudioPlayer();
  const { handleError } = useAuthToast();
  const isLoggedIn = currentUserId !== null;
  const { onWordClick, explorerModal } = useLessonWordExplorer(
    (courseLanguage ?? "").toLowerCase()
  );
  const { viewed, completed, streak, marking, markCompleted } = useLessonProgress({
    courseId,
    itemId: lesson.id,
    isLoggedIn,
  });

  const content = lesson.content;
  const isRTL = RTL_LANGUAGES.includes((courseLanguage ?? "").toLowerCase());
  const dir: TextDir = isRTL ? "rtl" : "ltr";

  const onTtsError = (error: unknown) => handleError(error, t("courses.lesson.generatingAudio"));

  const generatedQuestions = generateExercises(
    content.vocabulary?.items ?? [],
    content.dialogue?.lines ?? [],
    content.exercises?.questions ?? [],
    {
      whatDoesItMean: (word: string) =>
        t("courses.lesson.exerciseQuestions.whatDoesItMean", { word }),
      fillBlank: (example: string) => t("courses.lesson.exerciseQuestions.fillBlank", { example }),
      arrangeWords: t("courses.lesson.exerciseQuestions.arrangeWords"),
      translateToTarget: t("courses.lesson.exerciseQuestions.translateToTarget"),
    },
    lesson.id
  );

  const sections: SectionMeta[] = SECTION_ORDER.filter((section) => {
    switch (section.id) {
      case "dialogue":
        return !!content.dialogue && content.dialogue.lines.length > 0;
      case "article":
        return !!content.article && content.article.paragraphs.length > 0;
      case "vocabulary":
        return !!content.vocabulary && content.vocabulary.items.length > 0;
      case "grammar":
        return !!content.grammar && content.grammar.body.trim().length > 0;
      case "exercises":
        return generatedQuestions.length > 0;
      case "review":
        return true;
      default:
        return false;
    }
  });

  const [activeTab, setActiveTab] = useState<TabId>(() => sections[0]?.id ?? "dialogue");
  const [visited, setVisited] = useState<Set<TabId>>(
    () => new Set(sections[0] ? [sections[0].id] : [])
  );

  const tts: TtsControls = {
    speak,
    playOrReplay,
    isLoading,
    isLoggedIn,
    onTtsError,
    isPlaying,
    hasAudio,
    currentTime,
    duration,
    speed,
    seek,
    togglePlayPause,
    setSpeed,
  };

  const goToTab = (id: TabId) => {
    setActiveTab(id);
    setVisited((previous) => (previous.has(id) ? previous : new Set([...previous, id])));
  };

  const currentIndex = sections.findIndex((section) => section.id === activeTab);
  const goPrev = () => {
    const previous = sections[currentIndex - 1];
    if (currentIndex > 0 && previous) goToTab(previous.id);
  };
  const goNext = () => {
    const next = sections[currentIndex + 1];
    if (currentIndex >= 0 && currentIndex < sections.length - 1 && next) {
      goToTab(next.id);
    }
  };

  return (
    <div className="lesson-content">
      <VStack gap={6} align="stretch">
        <HStack justify="between" align="start" wrap gap={4}>
          <div>
            <Heading level="h1" dir={dir}>
              {lesson.title}
            </Heading>
            <Text as="p" size="sm" tone="muted" className="mt-1">
              {courseTitle}
            </Text>
          </div>
          <HStack gap={1} align="center" className="shrink-0">
            {LESSON_SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setSpeed(rate)}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                  speed === rate
                    ? "bg-primary-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {rate}×
              </button>
            ))}
          </HStack>
        </HStack>

        <LessonDotsNav
          sections={sections}
          active={activeTab}
          visited={visited}
          onChange={goToTab}
        />

        <SectionShell id={activeTab}>
          <VStack gap={6} align="stretch">
            {activeTab === "dialogue" && content.dialogue && (
              <DialogueSection
                lines={content.dialogue.lines}
                illustration={content.illustration?.dialogue}
                dir={dir}
                onWordClick={onWordClick}
                tts={tts}
              />
            )}
            {activeTab === "article" && content.article && (
              <ArticleSection
                paragraphs={content.article.paragraphs}
                translation={content.article.translation}
                gender={content.article.gender}
                illustration={content.illustration?.article}
                dir={dir}
                onWordClick={onWordClick}
                tts={tts}
              />
            )}
            {activeTab === "vocabulary" && content.vocabulary && (
              <VocabularySection
                items={content.vocabulary.items}
                courseId={courseId}
                lessonId={lesson.id}
                dir={dir}
                tts={tts}
              />
            )}
            {activeTab === "grammar" && content.grammar && (
              <GrammarSection body={content.grammar.body} tts={tts} />
            )}
            {activeTab === "exercises" && generatedQuestions.length > 0 && (
              <ExerciseSection questions={generatedQuestions} />
            )}
            {activeTab === "review" && (
              <LessonReviewSection
                courseId={courseId}
                lessonId={lesson.id}
                currentUserId={currentUserId}
                completed={completed}
              />
            )}
          </VStack>
        </SectionShell>

        <LessonActionBar
          isFirst={currentIndex <= 0}
          isLast={currentIndex >= sections.length - 1}
          onPrev={goPrev}
          onNext={goNext}
          isLoggedIn={isLoggedIn}
          viewed={viewed}
          completed={completed}
          streak={streak}
          marking={marking}
          onMarkComplete={() => void markCompleted()}
        />
      </VStack>

      {explorerModal}
    </div>
  );
}
