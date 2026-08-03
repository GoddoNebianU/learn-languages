/**
 * 为课程课时生成插图——每课两张。
 *
 * 对于所选章节中的每课：
 *   0.（一次性）构建或加载课程级角色名册，让每个具名说话人在所有
 *      课时中有稳定的外貌。
 *   1. 跳过 PNG 已存在的目标（幂等，除非 --force）。
 *   2. 从名册中提取本课的角色表。
 *   3. 调用 DeepSeek 合成简洁的英文场景描述，显式列出角色（正确的
 *      人数、正确的性别）。
 *   4. 组合场景 + 角色外貌 + 固定风格 → FLUX 图片 prompt。
 *   5. 调用 OpenRouter 图片 API → base64 PNG。
 *   6. 保存 PNG 到 public/courses/{slug}/illustrations/{lesson-id}-{target}.png。
 *
 * 插图路径不存储在课时 JSON 中——运行时加载器（course-data.ts）按
 * 约定从 courseId + lessonId 推导路径。
 *
 * 用法：
 *   OPENROUTER_API_KEY=REDACTED
 *     npx tsx scripts/course-gen/generate-illustrations.ts \
 *     --course uyghur --chapters 2 --concurrency 3
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { callDeepSeek, printCost } from "../shared/llm-client";
import { generateImage, printImageCost } from "../shared/image-client";
import {
  buildScenePrompt,
  buildImagePrompt,
  extractCast,
  type IllustrationTarget,
  type CastMember,
} from "./illustration-prompt";
import { ensureRoster, rosterStats, type CharacterRoster } from "./character-roster";
import { loadManifest } from "./manifest";
import { loadSyllabus } from "./generate-course";
import type { Syllabus, LessonFile } from "./course-types";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses");
const PUBLIC_DIR = join(__dirname, "..", "..", "public", "courses");

const TARGETS: IllustrationTarget[] = ["dialogue", "article"];

// ============================================
// CLI 命令行参数
// ============================================

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (key: string, fallback = ""): string => {
    const i = args.indexOf(`--${key}`);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const getNum = (key: string, fallback: number): number => {
    const v = get(key);
    return v ? parseInt(v, 10) : fallback;
  };
  const course = get("course");
  const chapters = getNum("chapters", 999);
  const concurrency = getNum("concurrency", 3);
  const force = args.includes("--force");
  const regenRoster = args.includes("--regen-roster");

  if (!course) {
    console.error(
      "Usage: npx tsx generate-illustrations.ts --course <slug> [--chapters N] [--concurrency 3] [--force] [--regen-roster]"
    );
    process.exit(1);
  }
  return { course, chapters, concurrency, force, regenRoster };
}

// ============================================
// 类型与辅助函数
// ============================================

type TargetWorkItem = {
  chapterIdx: number;
  lessonIdx: number;
  lessonId: string;
  target: IllustrationTarget;
  lessonPath: string;
  imagePath: string;
};

function loadLessonFile(lessonPath: string): LessonFile | null {
  try {
    return JSON.parse(readFileSync(lessonPath, "utf8")) as LessonFile;
  } catch {
    return null;
  }
}

function buildWorkItems(
  syllabus: Syllabus,
  courseDir: string,
  chapterCount: number,
  force: boolean
): { items: TargetWorkItem[]; skipped: number } {
  const items: TargetWorkItem[] = [];
  let skipped = 0;
  const chapterLimit = Math.min(chapterCount, syllabus.chapters.length);
  const manifest = loadManifest(courseDir);

  for (let ci = 0; ci < chapterLimit; ci++) {
    const chapter = syllabus.chapters[ci];
    for (let li = 0; li < chapter.lessons.length; li++) {
      const lesson = chapter.lessons[li];
      const lessonPath = manifest.get(lesson.id);
      if (!lessonPath || !existsSync(lessonPath)) {
        skipped++;
        continue;
      }

      for (const target of TARGETS) {
        const fileName = `${lesson.id}-${target}.png`;
        const imagePath = join(PUBLIC_DIR, syllabus.id, "illustrations", fileName);

        if (!force && existsSync(imagePath)) {
          skipped++;
          continue;
        }
        items.push({
          chapterIdx: ci,
          lessonIdx: li,
          lessonId: lesson.id,
          target,
          lessonPath,
          imagePath,
        });
      }
    }
  }
  return { items, skipped };
}

async function runBatch<T>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<void>
) {
  for (let i = 0; i < items.length; i += concurrency) {
    const batch = items.slice(i, i + concurrency);
    await Promise.all(batch.map((item, j) => fn(item, i + j)));
  }
}

// ============================================
// 按目标的生成管线
// ============================================

async function generateOneIllustration(
  syllabus: Syllabus,
  roster: CharacterRoster,
  wi: TargetWorkItem,
  index: number,
  total: number
): Promise<void> {
  const t0 = Date.now();
  const lesson = loadLessonFile(wi.lessonPath);
  if (!lesson) throw new Error(`Cannot read lesson file: ${wi.lessonPath}`);

  const cast: CastMember[] = extractCast(wi.target, lesson, roster);

  const synthPrompt = buildScenePrompt(
    wi.target,
    syllabus,
    wi.chapterIdx,
    wi.lessonIdx,
    lesson,
    cast
  );
  const { content: sceneDescription } = await callDeepSeek(
    [
      {
        role: "system",
        content: "You are a visual art director. Reply with ONE English sentence only.",
      },
      { role: "user", content: synthPrompt },
    ],
    { temperature: 0.4, thinking: false }
  );

  const imagePrompt = buildImagePrompt(sceneDescription.trim(), cast);
  const { b64 } = await generateImage(imagePrompt);

  mkdirSync(dirname(wi.imagePath), { recursive: true });
  writeFileSync(wi.imagePath, Buffer.from(b64, "base64"));

  const dur = Date.now() - t0;
  const castLabel = cast.length > 0 ? ` cast=${cast.length}` : "";
  console.log(`[${index + 1}/${total}] ${wi.lessonId}-${wi.target} OK (${dur}ms${castLabel})`);
}

// ============================================
// 主入口
// ============================================

async function main() {
  const { course, chapters, concurrency, force, regenRoster } = parseArgs();
  const courseDir = join(DATA_DIR, course);

  const syllabus = loadSyllabus(course);
  console.log(`Course: ${syllabus.course.title} (${course})`);

  const roster = await ensureRoster({
    courseDir,
    courseLanguage: syllabus.course.language,
    learnerLanguage: syllabus.course.learnerLanguage,
    regen: regenRoster,
  });
  const stats = rosterStats(roster);
  console.log(`Character roster: ${stats.count} characters (${stats.names.join(", ") || "none"})`);

  const { items, skipped } = buildWorkItems(syllabus, courseDir, chapters, force);
  console.log(
    `Targets: ${items.length + skipped} total, ${skipped} done (skip), ${items.length} to generate`
  );

  if (items.length === 0) {
    console.log("All illustrations already generated. Use --force to regenerate.");
    return;
  }

  let ok = 0;
  let fail = 0;

  await runBatch(items, concurrency, async (wi, i) => {
    try {
      await generateOneIllustration(syllabus, roster, wi, i, items.length);
      ok++;
    } catch (err) {
      fail++;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[${i + 1}/${items.length}] ${wi.lessonId}-${wi.target} FAILED: ${msg}`);
    }
  });

  console.log(`\nDone: ${ok} ok, ${fail} failed, ${skipped} skipped`);
  printCost("DeepSeek (scene synthesis + roster)");
  printImageCost("OpenRouter (image generation)");
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
