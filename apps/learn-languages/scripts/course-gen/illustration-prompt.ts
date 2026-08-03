/**
 * 插图 prompt 构造。
 *
 * SRP：只构建 prompt。不关心 API 调用、文件 I/O 或编排。每课两个
 * 插图目标：
 *
 * 1. Dialogue — 捕捉对话场景（谁、在哪、在做什么）
 * 2. Article  — 捕捉文章/故事的主要事件
 *
 * 角色感知的 PROMPT
 *   每个场景 prompt 和每个图片 prompt 都携带一个显式的 CAST 列表，
 *   该列表派生自课时内容 + 课程级角色名册。角色表强制"插图中的人物
 *   必须与内容匹配"：
 *     - 渲染正确的人数（2 个对话说话人 → 2 个人）。
 *     - 每个角色的性别和视觉外貌来自名册，所以同一角色跨课时看起来
 *       一致。
 *     - 文章旁白在其名字出现在文章正文中时获得名册外貌，否则使用
 *       与性别匹配的回退描述。
 *
 * `ILLUSTRATION_STYLE_BASE` 是固定的美术方向（调色板 + 画法），前置
 * 于每个图片 prompt，保证所有课程中每张插图的视觉一致性。构图指导
 * 按角色表规模切换——单人镜头 vs. 多人场景。
 */
import type { Syllabus, LessonFile } from "./course-types";
import type { CharacterRoster } from "./character-roster";

/**
 * 前置于每个图片 prompt 的固定美术方向。仅调色板和画法——构图按
 * 目标的角色表规模单独决定。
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
  /** 目标语言中的说话人名字。无具名文章旁白时为空。 */
  name: string;
  gender: "male" | "female";
  /** 一句英文视觉描述（来自名册或回退）。 */
  appearance: string;
}

// ============================================
// 角色表提取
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
 * 构建对话插图的角色表：本课对话中的每个唯一说话人，按首次出现
 * 排序，外貌从名册中获取（名册缺失时使用与性别匹配的回退）。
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
 * 构建文章插图的角色表。旁白来自 `article.gender`；如果其名册注册
 * 名字出现在文章正文或翻译中，我们使用名册外貌。文章正文中提及的
 * 任何其他名册名字作为次要角色添加，使多人文章展示所有人。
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
// 角色表格式化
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
// 场景合成 prompt（DeepSeek）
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
// 图片 prompt 组装（FLUX）
// ============================================

/**
 * 组合发送给 FLUX 的最终图片 prompt。场景描述已经引用了角色；我们
 * 再次附加具体外貌，让 FLUX 用正确的视觉特征（和正确的人数）渲染
 * 每个角色。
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
