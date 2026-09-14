"use client";

import { useState, useEffect } from "react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { Heading } from "@goddonebianu/design-system/heading";
import { Text } from "@goddonebianu/design-system/text";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { useAuthToast } from "@/hooks/useAuthToast";
import { useLessonWordExplorer } from "./useLessonWordExplorer";
import { LessonDotsNav } from "./LessonDotsNav";
import { LessonActionBar } from "./LessonActionBar";
import { SectionShell } from "./SectionShell";
import { DialogueSection } from "./sections/DialogueSection";
import { ArticleSection } from "./sections/ArticleSection";
import { VocabularySection } from "./sections/VocabularySection";
import { GrammarSection } from "./sections/GrammarSection";
import { ExerciseSection } from "./sections/ExerciseSection";
import { CommentSection } from "../../CommentSection";
import {
  actionMarkLessonViewed,
  actionMarkLessonCompleted,
} from "@/modules/course/course-progress-action";
import { generateExercises } from "@/lib/exercise-generator";
import type { ActionOutputChapterItem } from "@/modules/course/course-action-dto";
import type { LessonContent } from "@/modules/course/course-content-schemas";
import { lessonContentSchema } from "@/modules/course/course-content-schemas";
import { SECTION_ORDER, LESSON_SPEED_OPTIONS } from "./types";
import type { TabId, SectionMeta, TtsControls } from "./types";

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

export function LessonViewClient({
  lesson,
  courseTitle,
  courseId,
  courseLanguage,
  currentUserId,
}: LessonViewClientProps) {
  const t = useTranslations("courses.lesson");
  const te = useTranslations("courses.lesson.exerciseQuestions");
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
  const onTtsError = (err: unknown) => handleError(err, t("generatingAudio"));
  const isLoggedIn = !!currentUserId;
  const content = parseLesson(lesson.content);
  const isRTL = RTL_LANGUAGES.includes((courseLanguage || "").toLowerCase());
  const dir = isRTL ? "rtl" : "ltr";
  const ql = (courseLanguage || "").toLowerCase();
  const { onWordClick: handleDictClick, explorerModal } = useLessonWordExplorer(ql);

  const [completed, setCompleted] = useState(false);
  const [markingDone, setMarkingDone] = useState(false);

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
    lesson.id
  );

  const sections: SectionMeta[] = SECTION_ORDER.filter((s) => {
    switch (s.id) {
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
    setVisited((prev) => (prev.has(id) ? prev : new Set([...prev, id])));
  };

  const currentIndex = sections.findIndex((s) => s.id === activeTab);
  const goPrev = () => {
    if (currentIndex > 0) goToTab(sections[currentIndex - 1].id);
  };
  const goNext = () => {
    if (currentIndex >= 0 && currentIndex < sections.length - 1) {
      goToTab(sections[currentIndex + 1].id);
    }
  };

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

  return (
    <div className="lesson-content">
      <VStack gap={6} align="stretch">
        <HStack justify="between" align="start" wrap>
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
                onWordClick={handleDictClick}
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
                onWordClick={handleDictClick}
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
              <VStack gap={6} align="stretch">
                <div className="flex justify-center pt-2">
                  {completed ? (
                    <Badge variant="success" className="gap-1 px-4 py-2 text-sm">
                      <Check size={16} /> {t("completed")}
                    </Badge>
                  ) : (
                    <Button
                      variant="default"
                      loading={markingDone}
                      onClick={handleMarkComplete}
                      className="gap-2"
                    >
                      <Check size={16} />
                      {t("markComplete")}
                    </Button>
                  )}
                </div>
                <CommentSection
                  courseId={courseId}
                  chapterItemId={lesson.id}
                  currentUserId={currentUserId}
                />
              </VStack>
            )}
          </VStack>
        </SectionShell>

        <LessonActionBar
          isFirst={currentIndex <= 0}
          isLast={currentIndex >= sections.length - 1}
          onPrev={goPrev}
          onNext={goNext}
        />
      </VStack>

      {explorerModal}
    </div>
  );
}
