/**
 * Stage 2: Generate course lesson JSONs from a reviewed syllabus.json.
 * Thinking mode OFF — content generation is straightforward, save cost.
 *
 * Usage:
 *   DEEPSEEK_API_KEY=REDACTED
 */

import { z } from "zod";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { callDeepSeek, stripMarkdownJson } from "./deepseek-client";
import { lessonContentSchema } from "../../src/modules/course/course-content-schemas";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses");
const CONCURRENCY = 8;

const lessonFileSchema = lessonContentSchema.extend({ title: z.string() });

const syllabusSchema = z.object({
  id: z.string(),
  course: z.object({
    title: z.string(),
    description: z.string(),
    language: z.string(),
    learnerLanguage: z.string(),
  }),
  chapters: z.array(z.object({
    id: z.string(),
    title: z.string(),
    goal: z.string(),
    lessons: z.array(z.object({
      id: z.string(),
      title: z.string(),
      role: z.enum(["intro", "expand", "synthesis", "review"]),
      grammarPoints: z.array(z.string()),
      vocabularyDomain: z.string(),
      dialogueScene: z.string(),
    })),
  })),
});

type Syllabus = z.infer<typeof syllabusSchema>;
type LessonSpec = Syllabus["chapters"][0]["lessons"][0];

function lessonFileName(lessonId: string, title: string): string {
  return `${lessonId}-${title.replace(/[：:]/g, "-")}.json`;
}

function buildPreviousContext(syllabus: Syllabus, chapterIdx: number, lessonIdx: number): string {
  const lines: string[] = [];
  for (let ci = 0; ci <= chapterIdx; ci++) {
    const ch = syllabus.chapters[ci];
    const maxLi = ci < chapterIdx ? ch.lessons.length : lessonIdx;
    for (let li = 0; li < maxLi; li++) {
      const l = ch.lessons[li];
      lines.push(`  ${l.id} ${l.title}: ${l.grammarPoints.join("、")}`);
    }
  }
  return lines.length > 0 ? `已学课程及语法点：\n${lines.join("\n")}` : "（本课为课程第一课）";
}

function buildLessonPrompt(syllabus: Syllabus, chapterIdx: number, lessonIdx: number): string {
  const chapter = syllabus.chapters[chapterIdx];
  const lesson = chapter.lessons[lessonIdx];
  const previous = buildPreviousContext(syllabus, chapterIdx, lessonIdx);
  const roleDesc: Record<string, string> = {
    intro: "引入新语法点",
    expand: "扩展相关语法点，复习上节课内容",
    synthesis: "综合运用本章已学语法点",
    review: "复习应用本章全部语法点，用真实场景固化",
  };
  const lang = syllabus.course.language;
  const learner = syllabus.course.learnerLanguage;

  return `你是一位语言教材编写专家。请根据以下大纲生成一课完整的教材内容。

## 课程信息
${syllabus.course.title}（${lang} → ${learner}）
${syllabus.course.description}

## 本章信息
${chapter.title}
目标：${chapter.goal}

## 本课信息
标题：${lesson.title}
角色：${lesson.role}（${roleDesc[lesson.role]}）
语法点：${lesson.grammarPoints.join("、")}
词汇域：${lesson.vocabularyDomain}
对话场景：${lesson.dialogueScene}

## 前置内容
${previous}

## 生成要求
1. article：5-8 句短文（${lang}），附${learner}翻译
2. dialogue：6-8 行对话，每行含 speaker、text（${lang}）、translation（${learner}）
3. vocabulary：10-12 个词汇，每个含 word、pronunciation（IPA或罗马音）、translation（${learner}）、partOfSpeech、example（${lang}例句）、exampleTranslation（${learner}翻译）
4. grammar：Markdown 格式语法讲解，含例句和表格
5. exercises：4 道练习题（2 道选择题 + 2 道填空题）
   - 选择题 type="MULTIPLE_CHOICE"，answer 为选项索引（数字 0-3）
   - 填空题 type="FILL_BLANK"，answer 为答案字符串
6. ${lesson.role === "review" ? "本课为复习课，请在对话和练习中综合运用本章全部语法点和词汇。" : "在对话和练习中适当复现前面已学的语法点。"}

## 输出格式
返回 JSON：
{
  "title": "${lesson.title}",
  "article": { "body": "...", "translation": "..." },
  "dialogue": { "lines": [{ "speaker": "...", "text": "...", "translation": "..." }] },
  "vocabulary": { "items": [{ "word": "...", "pronunciation": "...", "translation": "...", "partOfSpeech": "...", "example": "...", "exampleTranslation": "..." }] },
  "grammar": { "body": "..." },
  "exercises": { "questions": [{ "type": "MULTIPLE_CHOICE", "question": "...", "options": ["..."], "answer": 0, "explanation": "..." }] }
}

只返回 JSON，不要任何其他文字。`;
}

type WorkItem = {
  chapterIdx: number;
  lessonIdx: number;
  filePath: string;
  lesson: LessonSpec;
};

async function generateLesson(syllabus: Syllabus, wi: WorkItem): Promise<void> {
  const prompt = buildLessonPrompt(syllabus, wi.chapterIdx, wi.lessonIdx);
  const content = await callDeepSeek(
    [
      { role: "system", content: "你是一位语言教材编写专家，只返回 JSON 格式的教材内容。" },
      { role: "user", content: prompt },
    ],
    { jsonMode: true, thinking: false, temperature: 0.4 },
  );

  const raw = JSON.parse(stripMarkdownJson(content));
  const result = lessonFileSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Schema validation: ${JSON.stringify(result.error.issues.slice(0, 3))}`);
  }
  writeFileSync(wi.filePath, JSON.stringify(result.data, null, 2) + "\n", "utf8");
}

function isLessonValid(filePath: string): boolean {
  if (!existsSync(filePath)) return false;
  try {
    const raw = JSON.parse(readFileSync(filePath, "utf8"));
    return lessonFileSchema.safeParse(raw).success;
  } catch {
    return false;
  }
}

async function main() {
  const courseSlug = process.argv[process.argv.indexOf("--course") + 1];
  if (!courseSlug) {
    console.error("Usage: npx tsx scripts/seed/generate-course.ts --course <slug>");
    process.exit(1);
  }

  const courseDir = join(DATA_DIR, courseSlug);
  const syllabusPath = join(courseDir, "syllabus.json");
  if (!existsSync(syllabusPath)) {
    console.error(`syllabus.json not found: ${syllabusPath}`);
    console.error("Run generate-syllabus.ts first.");
    process.exit(1);
  }

  const syllabus = syllabusSchema.parse(JSON.parse(readFileSync(syllabusPath, "utf8")));
  mkdirSync(courseDir, { recursive: true });

  const meta = {
    id: syllabus.id,
    course: syllabus.course,
    chapters: syllabus.chapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      lessons: ch.lessons.map((l) => ({ id: l.id, file: lessonFileName(l.id, l.title) })),
    })),
  };
  writeFileSync(join(courseDir, "meta.json"), JSON.stringify(meta, null, 2) + "\n", "utf8");
  console.log("meta.json written");

  const workItems: WorkItem[] = [];
  let skipped = 0;
  syllabus.chapters.forEach((ch, ci) => {
    ch.lessons.forEach((lesson, li) => {
      const filePath = join(courseDir, lessonFileName(lesson.id, lesson.title));
      if (isLessonValid(filePath)) {
        skipped++;
      } else {
        workItems.push({ chapterIdx: ci, lessonIdx: li, filePath, lesson });
      }
    });
  });

  const totalLessons = syllabus.chapters.reduce((s, ch) => s + ch.lessons.length, 0);
  console.log(`Lessons: ${totalLessons} total, ${skipped} valid (skip), ${workItems.length} to generate`);

  if (workItems.length === 0) {
    console.log("All lessons already generated.");
    return;
  }

  let done = 0;
  let succeeded = 0;
  let failed = 0;

  async function processItem(wi: WorkItem) {
    try {
      await generateLesson(syllabus, wi);
      succeeded++;
      console.log(`[${done + 1}/${workItems.length}] ${wi.lesson.id} OK — ${wi.lesson.title}`);
    } catch (error) {
      failed++;
      console.error(`[${done + 1}/${workItems.length}] ${wi.lesson.id} FAILED: ${error instanceof Error ? error.message : error}`);
    }
    done++;
  }

  for (let i = 0; i < workItems.length; i += CONCURRENCY) {
    await Promise.all(workItems.slice(i, i + CONCURRENCY).map(processItem));
  }

  console.log(`\nDone! Succeeded: ${succeeded}, Failed: ${failed}, Skipped: ${skipped}`);
  if (failed > 0) console.log("Re-run to retry failed lessons (completed ones will be skipped).");
  console.log(`\nReminder: add "${syllabus.id}" to COURSE_SLUGS in src/modules/course/course-data.ts`);
}

main().catch((e) => { console.error(e); process.exit(1); });
