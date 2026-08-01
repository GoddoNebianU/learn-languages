/**
 * Stage 1: Generate a course syllabus (syllabus.json) via DeepSeek.
 * Thinking mode ON — curriculum design requires deep reasoning.
 *
 * Usage:
 *   DEEPSEEK_API_KEY=REDACTED
 *     --lang "Japanese" --learner "Chinese" --chapters 12 --level "beginner to intermediate"
 */

import { z } from "zod";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  callDeepSeek,
  stripMarkdownJson,
  printCost,
  critiqueAndRevise,
} from "../shared/llm-client";
import { loadProfile, buildProfileGuidance, type LanguageProfile } from "./language-profiles";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses");

const syllabusSchema = z.object({
  id: z.string(),
  course: z.object({
    title: z.string(),
    description: z.string(),
    language: z.string(),
    learnerLanguage: z.string(),
  }),
  languageAnalysis: z.object({
    script: z.string(),
    scriptEnforcement: z.string(),
    teachingPrinciples: z.string(),
  }),
  chapters: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      goal: z.string(),
      lessons: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          role: z.enum(["intro", "expand", "synthesis", "review"]),
          grammarPoints: z.array(z.string()),
          vocabularyDomain: z.string(),
          dialogueScene: z.string(),
        })
      ),
    })
  ),
});

type Syllabus = z.infer<typeof syllabusSchema>;

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (key: string, fallback = ""): string => {
    const i = args.indexOf(`--${key}`);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const lang = get("lang");
  const learner = get("learner", "Chinese");
  const chapters = parseInt(get("chapters", "12"), 10);
  const level = get("level", "beginner to intermediate");
  const noProfile = args.includes("--no-profile");

  if (!lang) {
    console.error(
      "Usage: npx tsx scripts/seed/generate-syllabus.ts --lang <language> [--learner Chinese] [--chapters 12] [--level 'beginner to intermediate'] [--no-profile]"
    );
    process.exit(1);
  }
  return { lang, learner, chapters, level, noProfile };
}

function buildPrompt(
  opts: { lang: string; learner: string; chapters: number; level: string },
  profile: LanguageProfile | null
): string {
  const profileGuidance = profile ? buildProfileGuidance(profile) : null;
  const analysisInstructions = profile
    ? `## 第一步：语言分析（来自权威教学档案，必须直接采用）
本语言存在结构化教学档案（research-derived profile），其语言分析（script、scriptEnforcement、teachingPrinciples）是权威参考。你必须把档案提供的内容**原样**填入 syllabus.languageAnalysis 的对应字段，不得自行发挥或简化。

档案内容如下：
${profileGuidance}

如果档案提供了 coreVocabulary、coreDialogueScenes、a1GrammarProgression，请把它们作为词汇域、对话场景、语法点递进的核心来源。`
    : `## 第一步：语言分析
请先分析${opts.lang}的语言特性，在 JSON 的 languageAnalysis 字段中返回：
- script: 该语言使用的文字系统名称（如 "Arabic"、"Latin"、"Cyrillic"、"Devanagari"）
- scriptEnforcement: 给课文生成AI的明确指令，要求使用什么文字、给出该文字的示例字符、明确禁止其他文字
- teachingPrinciples: 基于该语言形态特点的教学顺序建议（如黏着语应先名词形态后动词时态、元音和谐贯穿等）`;

  return `你是一位语言课程设计专家，精通外语教学法。请为以下语言学习课程设计完整的教学大纲。

## 课程信息
- 目标语言：${opts.lang}
- 学习者母语：${opts.learner}
- 级别：${opts.level}
- 章节数：${opts.chapters}
- 每章课时：4（共 ${opts.chapters * 4} 课）

## 语言要求（极其重要，必须严格遵守）
- 所有用户可见的文字（课程标题、课程描述、章节标题、课时标题、学习目标、语法点、词汇域、对话场景）必须完全使用学习者母语（${opts.learner}）。
- 禁止使用目标语言（${opts.lang}）的文字编写标题、描述或任何大纲字段。
- 禁止双语混排（例如 "${opts.lang} + ${opts.learner}" 拼接的标题是禁止的）。
- 标题中可以提及目标语言的名称（用学习者母语书写，如中文"日语"、英文"Japanese"），但不得使用目标语言自身的文字。
- 标题中不要标注学习者母语或受众群体（如"（中文母语者）"是多余的，learnerLanguage 字段已记录此信息）。
- 章节和课时的编号格式遵循学习者母语的命名习惯（如中文用"第一章/第1课"，英文用"Chapter 1/Lesson 1"）。

${analysisInstructions}

## 第二步：设计原则
1. 语法全覆盖：根据${opts.lang}的语法特点设计从基础到高级的完整递进路线。
2. 难度曲线平缓：每章只引入 1-3 个新语法点；前置语法点在后课反复出现。
3. 章内交叉重叠：每章 4 课遵循模板：
   - 第1课（intro/引入）：核心语法点 A + 主题词域
   - 第2课（expand/扩展）：语法点 B（与 A 相关）+ 复习 A
   - 第3课（synthesis/综合）：语法点 C + 融合 A、B
   - 第4课（review/复习）：A+B+C 综合应用 + 真实场景，不引入新语法
4. 应用导向：每章第4课用真实生活场景固化语法。
5. 词汇量：每课 10-12 个高频词汇，全课程覆盖 400-500 词。

## 输出格式
返回 JSON，结构如下：
{
  "id": "课程slug（小写英文，如 japanese）",
  "course": {
    "title": "课程标题，完全使用${opts.learner}（如"${opts.lang}入门到中级"），禁止使用目标语言文字或双语",
    "description": "课程描述（1-2句话），完全使用${opts.learner}",
    "language": "${opts.lang}英文名",
    "learnerLanguage": "${opts.learner}英文名"
  },
  "languageAnalysis": {
    "script": "该语言的文字系统名称",
    "scriptEnforcement": "给课文生成AI的指令，明确要求使用什么文字，给出示例字符，禁止其他文字",
    "teachingPrinciples": "基于语言形态特点的教学顺序建议"
  },
  "chapters": [
    {
      "id": "ch01",
      "title": "章节标题，使用${opts.learner}的章节编号习惯（如中文'第一章：...'、英文'Chapter 1: ...'）",
      "goal": "本章学习目标，使用${opts.learner}",
      "lessons": [
        { "id": "l01", "title": "课时标题，使用${opts.learner}的课时编号习惯", "role": "intro", "grammarPoints": ["用${opts.learner}描述的语法点"], "vocabularyDomain": "用${opts.learner}描述的词汇主题", "dialogueScene": "用${opts.learner}描述的对话场景" },
        { "id": "l02", "title": "...", "role": "expand", "grammarPoints": ["..."], "vocabularyDomain": "...", "dialogueScene": "..." },
        { "id": "l03", "title": "...", "role": "synthesis", "grammarPoints": ["..."], "vocabularyDomain": "...", "dialogueScene": "..." },
        { "id": "l04", "title": "...", "role": "review", "grammarPoints": ["..."], "vocabularyDomain": "...", "dialogueScene": "..." }
      ]
    }
  ]
}

要求：
- 章节编号 ch01, ch02, ...
- 课程编号全局连续递增 l01-l${opts.chapters * 4}（不要每章重新编号！第1章 l01-l04，第2章 l05-l08，依此类推）
- 每章恰好 4 课，role 分别为 intro, expand, synthesis, review
- 所有标题、描述、目标、语法点、词汇域、对话场景必须完全使用${opts.learner}，禁止目标语言文字或双语
- 只返回 JSON，不要任何其他文字。`;
}

async function main() {
  const opts = parseArgs();
  console.log(
    `Generating syllabus: ${opts.lang} → ${opts.learner}, ${opts.chapters} chapters, ${opts.level}`
  );

  const profile = opts.noProfile ? null : loadProfile(opts.lang);
  if (profile) {
    console.log(
      `Loaded research-derived profile: ${profile.script.name} (${profile.script.letterCount} letters, source: ${profile.source ?? profile.slug})`
    );
  } else if (!opts.noProfile) {
    console.log("No profile found — falling back to LLM free-form language analysis");
  } else {
    console.log("Profile disabled via --no-profile");
  }
  console.log("Calling DeepSeek (thinking mode ON)...");

  let syllabus: Syllabus | null = null;

  for (let attempt = 0; attempt <= 2; attempt++) {
    const { content } = await callDeepSeek(
      [
        { role: "system", content: "你是一位语言课程设计专家，只返回 JSON 格式的教学大纲。" },
        { role: "user", content: buildPrompt(opts, profile) },
      ],
      { jsonMode: true, thinking: true, temperature: 0.5 }
    );

    try {
      const raw = JSON.parse(stripMarkdownJson(content));
      const result = syllabusSchema.safeParse(raw);
      if (result.success) {
        syllabus = result.data;
        break;
      }
      console.error(
        `Attempt ${attempt + 1}: validation failed: ${JSON.stringify(result.error.issues.slice(0, 2))}`
      );
    } catch (e) {
      console.error(
        `Attempt ${attempt + 1}: JSON parse failed: ${e instanceof Error ? e.message : e}`
      );
    }
  }

  if (!syllabus) {
    console.error("All attempts failed.");
    process.exit(1);
  }

  console.log("Self-critique pass (thinking mode ON)...");
  const critiquePrompt = `请审查以下教学大纲 JSON 的教学质量，逐一检查并指出具体问题：

1. 【语言一致性（最重要）】所有标题、描述、目标、语法点、词汇域、对话场景是否完全使用学习者母语（${opts.learner}）？有没有混入目标语言（${opts.lang}）的文字？有没有双语拼接的标题？
2. 【语法递进】对于${opts.lang}的形态特点，教学顺序是否最优？前置语法点是否在后续课程中反复出现？有没有语法点引入过早或过晚？
3. 【章节结构】每章第4课（review角色）是否为纯应用课？是否有至少一章是应用导向（真实场景，不引入新语法）？
4. 【形态音系】元音和谐/性数配合等规则是否在第1章引入？后续相关后缀章节是否复习？
5. 【词汇分布】每课词汇量是否均匀（10-12词）？词汇主题是否有连贯性？
6. 【对话场景】是否具有文化真实性？

请列出所有问题和改进建议。`;

  const originalJson = JSON.stringify(syllabus, null, 2);
  const revisedJson = await critiqueAndRevise(originalJson, critiquePrompt);
  try {
    const revisedRaw = JSON.parse(stripMarkdownJson(revisedJson));
    const revisedResult = syllabusSchema.safeParse(revisedRaw);
    if (revisedResult.success) {
      syllabus = revisedResult.data;
      console.log("Syllabus improved after self-critique");
    } else {
      console.log("Self-critique output invalid, keeping original");
    }
  } catch {
    console.log("Self-critique JSON parse failed, keeping original");
  }

  const courseDir = join(DATA_DIR, syllabus.id);
  mkdirSync(courseDir, { recursive: true });
  const syllabusPath = join(courseDir, "syllabus.json");
  writeFileSync(syllabusPath, JSON.stringify(syllabus, null, 2) + "\n", "utf8");

  const totalLessons = syllabus.chapters.reduce((sum, ch) => sum + ch.lessons.length, 0);
  console.log(`\nSyllabus saved: ${syllabusPath}`);
  console.log(`Course: ${syllabus.course.title}`);
  console.log(`Chapters: ${syllabus.chapters.length}, Lessons: ${totalLessons}`);
  console.log(`\nNext steps:`);
  console.log(`  1. Review and edit ${syllabusPath}`);
  console.log(
    `  2. Run: DEEPSEEK_API_KEY=REDACTED
  );
  printCost("Syllabus generation");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
