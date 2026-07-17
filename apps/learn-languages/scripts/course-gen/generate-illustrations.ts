/**
 * Generate illustrations for course lessons — two per lesson.
 *
 * For each lesson in the selected chapters:
 *   1. Skip targets whose PNG already exists (idempotent, unless --force).
 *   2. Call DeepSeek to synthesize a concise English scene description
 *      from the lesson content (dialogue lines or article body).
 *   3. Combine scene + fixed style descriptor → FLUX image prompt.
 *   4. Call OpenRouter image API → base64 PNG.
 *   5. Save PNG to public/courses/{slug}/illustrations/{lesson-id}-{target}.png.
 *
 * Illustration paths are NOT stored in lesson JSON — the runtime loader
 * (course-data.ts) derives them from courseId + lessonId by convention.
 *
 * Usage:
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
  type IllustrationTarget,
} from "./illustration-prompt";
import { loadManifest } from "./manifest";
import { loadSyllabus } from "./generate-course";
import type { Syllabus, LessonFile } from "./course-types";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses");
const PUBLIC_DIR = join(__dirname, "..", "..", "public", "courses");

const TARGETS: IllustrationTarget[] = ["dialogue", "article"];

// ============================================
// CLI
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

  if (!course) {
    console.error(
      "Usage: npx tsx generate-illustrations.ts --course <slug> [--chapters N] [--concurrency 3] [--force]",
    );
    process.exit(1);
  }
  return { course, chapters, concurrency, force };
}

// ============================================
// Types & helpers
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
  force: boolean,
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
  fn: (item: T, index: number) => Promise<void>,
) {
  for (let i = 0; i < items.length; i += concurrency) {
    const batch = items.slice(i, i + concurrency);
    await Promise.all(batch.map((item, j) => fn(item, i + j)));
  }
}

// ============================================
// Per-target pipeline
// ============================================

async function generateOneIllustration(
  syllabus: Syllabus,
  wi: TargetWorkItem,
  index: number,
  total: number,
): Promise<void> {
  const t0 = Date.now();
  const lesson = loadLessonFile(wi.lessonPath);
  if (!lesson) throw new Error(`Cannot read lesson file: ${wi.lessonPath}`);

  const synthPrompt = buildScenePrompt(
    wi.target,
    syllabus,
    wi.chapterIdx,
    wi.lessonIdx,
    lesson,
  );
  const { content: sceneDescription } = await callDeepSeek(
    [
      { role: "system", content: "You are a visual art director. Reply with ONE English sentence only." },
      { role: "user", content: synthPrompt },
    ],
    { temperature: 0.4, thinking: false },
  );

  const imagePrompt = buildImagePrompt(sceneDescription.trim());
  const { b64 } = await generateImage(imagePrompt);

  mkdirSync(dirname(wi.imagePath), { recursive: true });
  writeFileSync(wi.imagePath, Buffer.from(b64, "base64"));

  const dur = Date.now() - t0;
  console.log(`[${index + 1}/${total}] ${wi.lessonId}-${wi.target} OK (${dur}ms)`);
}

// ============================================
// Main
// ============================================

async function main() {
  const { course, chapters, concurrency, force } = parseArgs();
  const courseDir = join(DATA_DIR, course);

  const syllabus = loadSyllabus(course);
  console.log(`Course: ${syllabus.course.title} (${course})`);

  const { items, skipped } = buildWorkItems(syllabus, courseDir, chapters, force);
  console.log(
    `Targets: ${items.length + skipped} total, ${skipped} done (skip), ${items.length} to generate`,
  );

  if (items.length === 0) {
    console.log("All illustrations already generated. Use --force to regenerate.");
    return;
  }

  let ok = 0;
  let fail = 0;

  await runBatch(items, concurrency, async (wi, i) => {
    try {
      await generateOneIllustration(syllabus, wi, i, items.length);
      ok++;
    } catch (err) {
      fail++;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[${i + 1}/${items.length}] ${wi.lessonId}-${wi.target} FAILED: ${msg}`);
    }
  });

  console.log(`\nDone: ${ok} ok, ${fail} failed, ${skipped} skipped`);
  printCost("DeepSeek (scene synthesis)");
  printImageCost("OpenRouter (image generation)");
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
