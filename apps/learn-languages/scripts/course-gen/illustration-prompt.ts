/**
 * Illustration prompt construction.
 *
 * SRP: builds prompts only. Knows nothing about API calls, file I/O, or
 * orchestration. Two illustration targets per lesson:
 *
 * 1. Dialogue — captures the conversation scene (who, where, what's happening)
 * 2. Article  — captures the main event of the article/story
 *
 * CHARACTER-AWARE PROMPTS
 *   Every scene prompt and every image prompt carries an explicit CAST list
 *   derived from the lesson content + the per-course character roster. The
 *   cast enforces "characters in the illustration must match the content":
 *     - The right headcount is rendered (2 dialogue speakers → 2 people).
 *     - Each character's gender and visual appearance come from the roster,
 *       so the same character looks consistent across lessons.
 *     - Article narrators get their roster appearance when their name is
 *       mentioned in the article body, or a gender-appropriate fallback.
 *
 * `ILLUSTRATION_STYLE_BASE` is the fixed art direction (palette + technique)
 * prepended to every image prompt, guaranteeing visual consistency across
 * every illustration in every course. Composition guidance varies by cast
 * size — a single-subject shot vs. a multi-character scene.
 */
import type { Syllabus, LessonFile } from "./course-types";
import type { CharacterRoster } from "./character-roster";

/**
 * Fixed art direction prepended to every image prompt. Palette and technique
 * ONLY — composition is decided per-target based on cast size.
 */
export const ILLUSTRATION_STYLE_BASE = [
  "Flat vector illustration with a warm earthy color palette",
  "(terracotta, cream, olive green, deep blue accents).",
  "Minimalist language-learning textbook art style:",
  "clean geometric shapes, soft gradients, friendly inviting atmosphere.",
  "No text, no letters, no words, no writing anywhere in the image.",
].join(" ");

const COMPOSITION_SINGLE = "Single central subject, well-composed, generous negative space.";
const COMPOSITION_MULTI =
  "All listed characters shown clearly, full-body, side by side, visually distinct from one another.";

const APPEARANCE_FALLBACK_FEMALE = "a young woman with culturally authentic clothing and hairstyle";
const APPEARANCE_FALLBACK_MALE = "a young man with culturally authentic clothing and hairstyle";

export function fallbackAppearance(gender: "male" | "female"): string {
  return gender === "female" ? APPEARANCE_FALLBACK_FEMALE : APPEARANCE_FALLBACK_MALE;
}

export type IllustrationTarget = "dialogue" | "article";

export interface CastMember {
  /** Speaker name in the target language. Empty for an unnamed article narrator. */
  name: string;
  gender: "male" | "female";
  /** One-sentence English visual description (from roster or fallback). */
  appearance: string;
}

// ============================================
// Cast extraction
// ============================================

type SceneContext = {
  language: string;
  learnerLanguage: string;
  lessonTitle: string;
};

function buildBaseContext(syllabus: Syllabus, chapterIdx: number, lessonIdx: number): SceneContext {
  const lesson = syllabus.chapters[chapterIdx].lessons[lessonIdx];
  return {
    language: syllabus.course.language,
    learnerLanguage: syllabus.course.learnerLanguage,
    lessonTitle: lesson.title,
  };
}

function rosterLookup(roster: CharacterRoster, name: string): CastMember | null {
  const entry = roster[name];
  if (!entry) return null;
  return { name: entry.name, gender: entry.gender, appearance: entry.appearance };
}

/**
 * Build the cast for a dialogue illustration: every unique speaker in this
 * lesson's dialogue, in order of first appearance, with appearance pulled
 * from the roster (or a gender-appropriate fallback when the roster misses).
 */
export function extractDialogueCast(lesson: LessonFile, roster: CharacterRoster): CastMember[] {
  const seen = new Set<string>();
  const out: CastMember[] = [];
  for (const line of lesson.dialogue?.lines ?? []) {
    const name = line.speaker.trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const hit = rosterLookup(roster, name);
    out.push(hit ?? { name, gender: line.gender, appearance: fallbackAppearance(line.gender) });
  }
  return out;
}

/**
 * Build the cast for an article illustration. The narrator comes from
 * `article.gender`; if their roster-registered name appears in the article
 * body or translation, we use the roster appearance. Any OTHER roster names
 * mentioned in the article body are added as secondary cast so multi-person
 * articles show everyone.
 */
export function extractArticleCast(lesson: LessonFile, roster: CharacterRoster): CastMember[] {
  if (!lesson.article) return [];
  const text = `${lesson.article.paragraphs.flat().join(" ")} ${lesson.article.translation ?? ""}`;
  const narratorGender = lesson.article.gender;
  const out: CastMember[] = [];
  const seen = new Set<string>();

  let narrator: CastMember | null = null;
  for (const [name, entry] of Object.entries(roster)) {
    if (entry.gender === narratorGender && text.includes(name)) {
      narrator = { name, gender: entry.gender, appearance: entry.appearance };
      seen.add(name);
      break;
    }
  }
  if (!narrator) {
    narrator = {
      name: "",
      gender: narratorGender,
      appearance: fallbackAppearance(narratorGender),
    };
  }
  out.push(narrator);

  for (const [name, entry] of Object.entries(roster)) {
    if (seen.has(name)) continue;
    if (text.includes(name)) {
      out.push({ name, gender: entry.gender, appearance: entry.appearance });
      seen.add(name);
    }
  }
  return out;
}

export function extractCast(
  target: IllustrationTarget,
  lesson: LessonFile,
  roster: CharacterRoster
): CastMember[] {
  return target === "dialogue"
    ? extractDialogueCast(lesson, roster)
    : extractArticleCast(lesson, roster);
}

// ============================================
// Cast formatting
// ============================================

function castLine(m: CastMember): string {
  const label = m.name ? `${m.name} (${m.gender})` : `narrator (${m.gender})`;
  return `- ${label}: ${m.appearance}`;
}

function castBlock(cast: CastMember[]): string {
  if (cast.length === 0) return "";
  return `\nCHARACTERS TO INCLUDE (use these exact appearances; do not invent other people):\n${cast
    .map(castLine)
    .join("\n")}\n`;
}

function castRequirement(cast: CastMember[]): string {
  if (cast.length >= 2) {
    return `The scene MUST include ALL ${cast.length} characters listed above, shown together and interacting.`;
  }
  if (cast.length === 1) {
    return `The scene MUST include the character listed above as the central subject.`;
  }
  return `The scene focuses on the setting and objects; at most one background figure.`;
}

// ============================================
// Scene synthesis prompts (DeepSeek)
// ============================================

function sceneRequirements(lang: string): string {
  return [
    "Describe only the VISUAL SCENE: objects, people, setting, action, atmosphere.",
    "Do NOT describe art style, medium, or technique — that is handled separately.",
    "Be specific and vivid: name concrete objects, colors, and actions.",
    `Culturally authentic to the ${lang}-speaking community.`,
    "Maximum 35 words. A single sentence. No preamble, no quotes.",
  ].join("\n");
}

function dialogueExcerpt(lesson: LessonFile, maxLines = 5): string {
  const lines = lesson.dialogue?.lines ?? [];
  return lines
    .slice(0, maxLines)
    .map(
      (l) => `${l.speaker}: ${l.sentences.join(" ")}${l.translation ? ` (${l.translation})` : ""}`
    )
    .join("\n");
}

export function buildDialogueScenePrompt(
  syllabus: Syllabus,
  chapterIdx: number,
  lessonIdx: number,
  lesson: LessonFile,
  cast: CastMember[]
): string {
  const ctx = buildBaseContext(syllabus, chapterIdx, lessonIdx);
  const syllabusLesson = syllabus.chapters[chapterIdx].lessons[lessonIdx];
  const excerpt = dialogueExcerpt(lesson);

  return `You are a visual art director for a language-learning textbook.
Produce ONE concise English sentence (max 35 words) describing the ideal illustration
that captures this conversation scene.

Course: ${ctx.language} for ${ctx.learnerLanguage} speakers
Lesson: ${ctx.lessonTitle}
Scene setting: ${syllabusLesson.dialogueScene}
${castBlock(cast)}
Dialogue excerpt (for action/context only — DO NOT describe the dialogue text):
${excerpt}

${castRequirement(cast)}
${sceneRequirements(ctx.language)}`;
}

export function buildArticleScenePrompt(
  syllabus: Syllabus,
  chapterIdx: number,
  lessonIdx: number,
  lesson: LessonFile,
  cast: CastMember[]
): string {
  const ctx = buildBaseContext(syllabus, chapterIdx, lessonIdx);
  const syllabusLesson = syllabus.chapters[chapterIdx].lessons[lessonIdx];
  const translation = lesson.article?.translation ?? "";
  const body = lesson.article?.paragraphs.flat().join(" ") ?? "";

  return `You are a visual art director for a language-learning textbook.
Produce ONE concise English sentence (max 35 words) describing the ideal illustration
that captures the main event of this article.

Course: ${ctx.language} for ${ctx.learnerLanguage} speakers
Lesson: ${ctx.lessonTitle}
Vocabulary theme: ${syllabusLesson.vocabularyDomain}
${castBlock(cast)}
Article (${ctx.learnerLanguage} translation): ${translation.slice(0, 400)}
Article (original ${ctx.language}): ${body.slice(0, 200)}

${castRequirement(cast)}
${sceneRequirements(ctx.language)}`;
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
  cast: CastMember[]
): string {
  return SCENE_BUILDERS[target](syllabus, chapterIdx, lessonIdx, lesson, cast);
}

// ============================================
// Image prompt assembly (FLUX)
// ============================================

/**
 * Compose the final image prompt sent to FLUX. The scene description already
 * references the cast; we re-append concrete appearances so FLUX renders
 * each character with the right visual features (and the right headcount).
 */
export function buildImagePrompt(sceneDescription: string, cast: CastMember[]): string {
  const composition = cast.length >= 2 ? COMPOSITION_MULTI : COMPOSITION_SINGLE;
  const base = sceneDescription.trim().replace(/[.\s]+$/, "");
  const castHint =
    cast.length > 0
      ? ` Featuring, left to right: ${cast.map((m) => m.appearance).join("; and ")}.`
      : "";
  return `${base}.${castHint} ${ILLUSTRATION_STYLE_BASE} ${composition} Square composition.`;
}

export function buildIllustrationAlt(target: IllustrationTarget, lessonTitle: string): string {
  return `Illustration for ${target}: ${lessonTitle}`;
}
