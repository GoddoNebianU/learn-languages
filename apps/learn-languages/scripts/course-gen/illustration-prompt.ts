/**
 * Illustration prompt construction.
 *
 * SRP: builds prompts only. Knows nothing about API calls, file I/O, or
 * orchestration. Two illustration targets per lesson:
 *
 * 1. Dialogue — captures the conversation scene (who, where, what's happening)
 * 2. Article  — captures the main event of the article/story
 *
 * ILLUSTRATION_STYLE is the fixed art direction prepended to every prompt,
 * guaranteeing visual consistency across every illustration in every course.
 */
import type { Syllabus, LessonFile } from "./course-types";

export const ILLUSTRATION_STYLE = [
  "Flat vector illustration with a warm earthy color palette",
  "(terracotta, cream, olive green, deep blue accents).",
  "Minimalist language-learning textbook art style:",
  "clean geometric shapes, soft gradients, friendly inviting atmosphere.",
  "No text, no letters, no words, no writing anywhere in the image.",
  "Single central subject, well-composed, generous negative space.",
].join(" ");

export type IllustrationTarget = "dialogue" | "article";

type SceneContext = {
  language: string;
  learnerLanguage: string;
  lessonTitle: string;
};

function buildBaseContext(
  syllabus: Syllabus,
  chapterIdx: number,
  lessonIdx: number,
): SceneContext {
  const lesson = syllabus.chapters[chapterIdx].lessons[lessonIdx];
  return {
    language: syllabus.course.language,
    learnerLanguage: syllabus.course.learnerLanguage,
    lessonTitle: lesson.title,
  };
}

function dialogueExcerpt(lesson: LessonFile, maxLines = 5): string {
  const lines = lesson.dialogue?.lines ?? [];
  return lines
    .slice(0, maxLines)
    .map((l) => `${l.speaker}: ${l.text}${l.translation ? ` (${l.translation})` : ""}`)
    .join("\n");
}

function sceneRequirements(lang: string): string {
  return [
    "Describe only the VISUAL SCENE: objects, people, setting, action, atmosphere.",
    "Do NOT describe art style, medium, or technique — that is handled separately.",
    "Be specific and vivid: name concrete objects, colors, and actions.",
    `Culturally authentic to the ${lang}-speaking community.`,
    "Maximum 30 words. A single sentence. No preamble, no quotes.",
  ].join("\n");
}

export function buildDialogueScenePrompt(
  syllabus: Syllabus,
  chapterIdx: number,
  lessonIdx: number,
  lesson: LessonFile,
): string {
  const ctx = buildBaseContext(syllabus, chapterIdx, lessonIdx);
  const syllabusLesson = syllabus.chapters[chapterIdx].lessons[lessonIdx];
  const excerpt = dialogueExcerpt(lesson);

  return `You are a visual art director for a language-learning textbook.
Produce ONE concise English sentence (max 30 words) describing the ideal illustration
that captures this conversation scene.

Course: ${ctx.language} for ${ctx.learnerLanguage} speakers
Lesson: ${ctx.lessonTitle}
Scene context: ${syllabusLesson.dialogueScene}
Dialogue excerpt:
${excerpt}

${sceneRequirements(ctx.language)}`;
}

export function buildArticleScenePrompt(
  syllabus: Syllabus,
  chapterIdx: number,
  lessonIdx: number,
  lesson: LessonFile,
): string {
  const ctx = buildBaseContext(syllabus, chapterIdx, lessonIdx);
  const syllabusLesson = syllabus.chapters[chapterIdx].lessons[lessonIdx];
  const translation = lesson.article?.translation ?? "";
  const body = lesson.article?.body ?? "";

  return `You are a visual art director for a language-learning textbook.
Produce ONE concise English sentence (max 30 words) describing the ideal illustration
that captures the main event of this article.

Course: ${ctx.language} for ${ctx.learnerLanguage} speakers
Lesson: ${ctx.lessonTitle}
Vocabulary theme: ${syllabusLesson.vocabularyDomain}
Article (${ctx.learnerLanguage} translation): ${translation.slice(0, 400)}
Article (original ${ctx.language}): ${body.slice(0, 200)}

${sceneRequirements(ctx.language)}`;
}

export function buildImagePrompt(sceneDescription: string): string {
  return `${sceneDescription}. ${ILLUSTRATION_STYLE}. Square composition.`;
}

const SCENE_BUILDERS = {
  dialogue: buildDialogueScenePrompt,
  article: buildArticleScenePrompt,
} as const;

export function buildScenePrompt(
  target: IllustrationTarget,
  syllabus: Syllabus,
  chapterIdx: number,
  lessonIdx: number,
  lesson: LessonFile,
): string {
  return SCENE_BUILDERS[target](syllabus, chapterIdx, lessonIdx, lesson);
}

export function buildIllustrationAlt(
  target: IllustrationTarget,
  lessonTitle: string,
): string {
  return `Illustration for ${target}: ${lessonTitle}`;
}
