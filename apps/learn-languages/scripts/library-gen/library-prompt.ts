/**
 * Prompt builders for library article generation.
 *
 * SRP: builds prompts only — no API calls, no file I/O. Mirrors the
 * course-gen illustration-prompt.ts pattern (pure functions + a fixed art
 * direction constant for cover illustrations).
 */
import type { Article } from "../../src/modules/library/article-schema";
import type { TopicSpec } from "./library-types";

/**
 * Fixed art direction for library cover illustrations. Prepended to every
 * synthesized scene so covers stay visually consistent across the library.
 */
export const LIBRARY_ILLUSTRATION_STYLE = [
  "Warm editorial illustration with a soft muted color palette",
  "(cream, terracotta, sage green, dusty blue accents).",
  "Modern magazine cover art style:",
  "clean shapes, gentle gradients, calm inviting atmosphere.",
  "No text, no letters, no words, no writing anywhere in the image.",
  "Single central subject, well-composed, generous negative space.",
].join(" ");

/** Phase A: ask DeepSeek for N article topic ideas in the target language. */
export function buildTopicsPrompt(lang: string, count: number, hint: string): string {
  const hintLine = hint ? `\n- 附加主题方向：${hint}` : "";
  return `你是一位${lang}阅读材料编辑。请为${lang}学习者构思 ${count} 篇适合阅读练习的短篇文章主题。

要求：
- 每篇文章只使用${lang}书写（禁止翻译、IPA、音标、释义、注释）
- 主题多样：涵盖文化、日常生活、自然、人物、节日、食物、旅行、历史等
- 难度适中：适合中级学习者阅读，内容具体有信息量
- slug 必须是小写英文、用连字符分隔（如 "spring-festival"），且 ${count} 个 slug 全局唯一
- title 用${lang}书写
- topic 是分类标签，用${lang}书写（如"文化"、"日常生活"）
- brief 用 1-2 句话描述文章应涵盖的内容（可用${lang}或英文）${hintLine}

返回 JSON 数组，结构如下，只返回 JSON：
[
  { "slug": "url-safe-latin-slug", "title": "${lang}标题", "topic": "${lang}分类", "brief": "内容指引" }
]`;
}

/** Phase B: ask DeepSeek to write one full article from a topic spec. */
export function buildArticlePrompt(
  lang: string,
  spec: TopicSpec,
  paragraphCount: number,
  todayIso: string
): string {
  return `你是一位${lang}作家。请根据以下主题写一篇${lang}短文。

主题：${spec.title}
分类：${spec.topic}
内容指引：${spec.brief}

要求（极其重要，必须严格遵守）：
- 全文只用${lang}书写。禁止任何翻译、IPA、音标、释义、注释、双语对照。
- 写恰好 ${paragraphCount} 个段落，每段 2-4 句话。
- 语言自然地道，语法正确，适合中级学习者阅读。
- 内容具体、有信息量、有连贯性，避免空洞或重复。
- gender 字段选择最适合朗读此文的声音（"male" 或 "female"）。
- excerpt 是 1-2 句${lang}摘要，概括文章主旨。
- paragraphs 数组中每个元素是一个完整段落（不含标题）。

返回 JSON，结构如下，只返回 JSON：
{
  "slug": "${spec.slug}",
  "title": "${spec.title}",
  "language": "${lang}",
  "excerpt": "${lang}摘要",
  "gender": "male" 或 "female",
  "paragraphs": ["第一段……", "第二段……"],
  "topic": "${spec.topic}",
  "createdAt": "${todayIso}"
}`;
}

/** Phase C (optional): synthesize ONE English scene sentence for the cover illustration. */
export function buildCoverScenePrompt(article: Article): string {
  return `You are a visual art director for a language-learning library.
Produce ONE concise English sentence (max 30 words) describing the ideal cover illustration for this article.

Article language: ${article.language}
Article title: ${article.title}
Excerpt: ${article.excerpt}

Describe only the VISUAL SCENE: objects, people, setting, action, atmosphere.
Do NOT describe art style, medium, or technique — that is handled separately.
Be specific and vivid: name concrete objects, colors, and actions.
Culturally authentic to the ${article.language}-speaking community.
Maximum 30 words. A single sentence. No preamble, no quotes.`;
}

/** Combine a synthesized scene with the fixed art direction. */
export function buildCoverImagePrompt(sceneDescription: string): string {
  return `${sceneDescription}. ${LIBRARY_ILLUSTRATION_STYLE}. Square composition.`;
}
