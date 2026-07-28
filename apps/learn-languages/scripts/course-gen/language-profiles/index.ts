/**
 * Language profile loader.
 *
 * Loads a structured, research-derived language profile from
 * `scripts/course-gen/language-profiles/{slug}.json`. These profiles are
 * authored from the research docs in `docs/course-design/{slug}/` and are
 * treated as AUTHORITATIVE input to syllabus and lesson generation — they
 * replace the LLM's free-form `languageAnalysis` with hand-curated,
 * linguistically-accurate guidance.
 *
 * Profile schema is intentionally permissive (extra fields allowed) so the
 * research base can grow without breaking the loader.
 */

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const PROFILES_DIR = __dirname;

const letterSchema = z.object({
  letter: z.string(),
  uly: z.string(),
  ipa: z.string(),
});

const caseSchema = z.object({
  name: z.string(),
  suffix: z.string(),
  meaning: z.string(),
});

const tenseSchema = z.object({
  name: z.string(),
  suffix: z.string(),
});

const difficultySchema = z.object({
  issue: z.string(),
  severity: z.enum(["low", "medium", "high", "critical"]),
  prescription: z.string(),
});

export const languageProfileSchema = z.object({
  language: z.string(),
  learnerLanguage: z.string(),
  slug: z.string(),
  source: z.string().optional(),
  script: z.object({
    name: z.string(),
    direction: z.enum(["ltr", "rtl"]),
    letterCount: z.number(),
    description: z.string(),
    letters: z.array(letterSchema),
    scriptEnforcement: z.string(),
  }),
  phonology: z
    .object({
      vowels: z.number(),
      consonants: z.number(),
      harmony: z
        .object({
          backness: z.string(),
          rounding: z.string(),
          consonant: z.string(),
        })
        .partial(),
      chineseLearnerDifficulties: z.array(z.string()).optional(),
    })
    .optional(),
  grammar: z
    .object({
      type: z.string(),
      wordOrder: z.string(),
      noGender: z.boolean().optional(),
      noArticle: z.boolean().optional(),
      noTone: z.boolean().optional(),
      cases: z.array(caseSchema).optional(),
      possessiveSuffixes: z.array(z.object({ person: z.string(), suffix: z.string() })).optional(),
      verbTenses: z.array(tenseSchema).optional(),
      a1GrammarProgression: z.array(z.string()).optional(),
    })
    .optional(),
  teachingPrinciples: z.string(),
  learnerDifficulties: z.array(difficultySchema).optional(),
  coreVocabulary: z.record(z.string(), z.array(z.string())).optional(),
  coreDialogueScenes: z.array(z.string()).optional(),
  culturalAuthenticity: z.array(z.string()).optional(),
  textbooks: z
    .object({
      primary: z.string().optional(),
      chinesePrimary: z.string().optional(),
      grammar: z.string().optional(),
      dictionary: z.string().optional(),
    })
    .partial()
    .optional(),
});

export type LanguageProfile = z.infer<typeof languageProfileSchema>;

/**
 * Resolve a profile by language name (case-insensitive) or slug.
 * Returns null if no profile exists — callers should fall back to LLM analysis.
 */
export function loadProfile(byLangOrSlug: string): LanguageProfile | null {
  const candidates = [byLangOrSlug, byLangOrSlug.toLowerCase()];
  for (const c of candidates) {
    const path = join(PROFILES_DIR, `${c}.json`);
    if (existsSync(path)) {
      const raw = JSON.parse(readFileSync(path, "utf8"));
      return languageProfileSchema.parse(raw);
    }
  }

  // Match by `language` field inside the JSON (handles "Uyghur" → "uyghur.json").
  return matchByLanguageField(byLangOrSlug);
}

function matchByLanguageField(lang: string): LanguageProfile | null {
  const target = lang.toLowerCase().trim();
  const files = listProfileFiles();
  for (const f of files) {
    try {
      const raw = JSON.parse(readFileSync(f, "utf8"));
      const profileLang = String(raw?.language ?? "")
        .toLowerCase()
        .trim();
      const profileSlug = String(raw?.slug ?? "")
        .toLowerCase()
        .trim();
      if (profileLang === target || profileSlug === target) {
        return languageProfileSchema.parse(raw);
      }
    } catch {
      // skip malformed profiles silently — loader is best-effort
    }
  }
  return null;
}

function listProfileFiles(): string[] {
  try {
    // Avoid importing fs.promises to keep this synchronous & cheap.
    const fs = require("node:fs") as typeof import("node:fs");
    return fs
      .readdirSync(PROFILES_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => join(PROFILES_DIR, f));
  } catch {
    return [];
  }
}

/**
 * Format the profile's most impactful fields into a prompt fragment for the
 * syllabus generator. Returns null if no profile — caller falls back to LLM.
 *
 * The fragment intentionally covers the SAME ground the LLM was previously
 * asked to fill in via `languageAnalysis.scriptEnforcement` and
 * `languageAnalysis.teachingPrinciples`, but with research-curated content.
 */
// Memoized: byte-stable output is load-bearing for DeepSeek's prefix cache.
const _guidanceCache = new Map<string, string>();

export function buildProfileGuidance(profile: LanguageProfile): string {
  const cached = _guidanceCache.get(profile.slug);
  if (cached !== undefined) return cached;

  const sections: string[] = [];

  sections.push(
    `## 教学档案（来自研究文档 ${profile.source ?? "docs/course-design/" + profile.slug + "/"}，权威参考）`
  );

  sections.push(`### 文字系统：${profile.script.name}
${profile.script.description}
方向：${profile.script.direction === "rtl" ? "从右往左" : "从左往右"}
字母数：${profile.script.letterCount}

#### 文字执行规则（必须严格遵守）
${profile.script.scriptEnforcement}`);

  if (profile.phonology?.harmony) {
    const h = profile.phonology.harmony;
    sections.push(`### 语音和谐规则
${h.backness ? `- 后顾性（Backness）：${h.backness}` : ""}
${h.rounding ? `- 圆唇和谐（Rounding）：${h.rounding}` : ""}
${h.consonant ? `- 辅音和谐（Consonant）：${h.consonant}` : ""}`);
  }

  if (profile.grammar) {
    const g = profile.grammar;
    sections.push(`### 语法核心
- 类型：${g.type}
- 词序：${g.wordOrder}
${g.noGender ? "- 无语法性别" : ""}
${g.noArticle ? "- 无冠词" : ""}`);
    if (g.cases?.length) {
      sections.push(
        `#### 核心格（A1 必教）\n${g.cases.map((c) => `- ${c.name} ${c.suffix}：${c.meaning}`).join("\n")}`
      );
    }
    if (g.a1GrammarProgression?.length) {
      sections.push(
        `#### A1 语法教学顺序（必须按此推进）\n${g.a1GrammarProgression.map((p, i) => `${i + 1}. ${p}`).join("\n")}`
      );
    }
  }

  if (profile.learnerDifficulties?.length) {
    const lines = profile.learnerDifficulties.map(
      (d) => `- [${d.severity}] ${d.issue}：${d.prescription}`
    );
    sections.push(
      `### 学习者难点与处方（针对${profile.learnerLanguage}母语者）\n${lines.join("\n")}`
    );
  }

  sections.push(`### 教学原则（贯穿全课程）
${profile.teachingPrinciples}`);

  if (profile.coreDialogueScenes?.length) {
    sections.push(
      `### 必须覆盖的核心对话场景\n${profile.coreDialogueScenes.map((s, i) => `${i + 1}. ${s}`).join("\n")}`
    );
  }

  if (profile.culturalAuthenticity?.length) {
    sections.push(
      `### 文化真实性要求\n${profile.culturalAuthenticity.map((c) => `- ${c}`).join("\n")}`
    );
  }

  const result = sections.join("\n\n");
  _guidanceCache.set(profile.slug, result);
  return result;
}
