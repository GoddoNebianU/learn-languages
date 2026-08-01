import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { printCost } from "../shared/llm-client";
import { syllabusSchema, type Syllabus, type WorkItem } from "./course-types";
import { lessonFileName } from "./course-prompt";
import { isLessonValid, findFewShotExample } from "./course-validate";
import { buildCourseGraph } from "./langgraph/course-graph";
import type { CourseConfig, LessonResult } from "./langgraph/state";
import { initLogger, log } from "../shared/run-logger";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses");

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (key: string, fallback = ""): string => {
    const i = args.indexOf(`--${key}`);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const course = get("course");
  const maxAttempts = parseInt(get("max-attempts", "3"), 10);
  const concurrency = parseInt(get("concurrency", "50"), 10);
  const noFewShot = args.includes("--no-fewshot");
  if (!course) {
    console.error(
      "Usage: npx tsx generate-course.ts --course <slug> [--concurrency 50] [--max-attempts 3] [--no-fewshot]"
    );
    process.exit(1);
  }
  return { course, maxAttempts, concurrency, noFewShot };
}

export function loadSyllabus(courseSlug: string): Syllabus {
  const syllabusPath = join(DATA_DIR, courseSlug, "syllabus.json");
  if (!existsSync(syllabusPath)) {
    console.error(`syllabus.json not found: ${syllabusPath}`);
    process.exit(1);
  }
  const raw = JSON.parse(readFileSync(syllabusPath, "utf8"));
  // Split-mode: large syllabi keep chapters in per-chapter files (400-line cap).
  if (Array.isArray(raw.chapterFiles) && !Array.isArray(raw.chapters)) {
    const courseDir = join(DATA_DIR, courseSlug);
    raw.chapters = raw.chapterFiles.map((rel: unknown) => {
      if (typeof rel !== "string") {
        throw new Error(`chapterFiles entries must be strings, got: ${typeof rel}`);
      }
      const chPath = join(courseDir, rel);
      if (!existsSync(chPath)) {
        console.error(`chapter file referenced by chapterFiles not found: ${chPath}`);
        process.exit(1);
      }
      return JSON.parse(readFileSync(chPath, "utf8"));
    });
    delete raw.chapterFiles;
  }
  const syllabus = syllabusSchema.parse(raw);
  let counter = 0;
  for (const ch of syllabus.chapters) {
    for (const l of ch.lessons) {
      counter++;
      l.id = `l${String(counter).padStart(2, "0")}`;
    }
  }
  return syllabus;
}

function writeMeta(courseDir: string, syllabus: Syllabus) {
  const meta = {
    id: syllabus.id,
    course: syllabus.course,
    chapters: syllabus.chapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      lessons: ch.lessons.map((l) => ({ id: l.id, file: lessonFileName(l.id) })),
    })),
  };
  writeFileSync(join(courseDir, "meta.json"), JSON.stringify(meta, null, 2) + "\n", "utf8");
  log("meta-written", { course: syllabus.id });
}

function collectWork(syllabus: Syllabus, courseDir: string): { work: WorkItem[]; skipped: number } {
  const work: WorkItem[] = [];
  let skipped = 0;
  syllabus.chapters.forEach((ch, ci) => {
    ch.lessons.forEach((lesson, li) => {
      const filePath = join(courseDir, lessonFileName(lesson.id));
      if (isLessonValid(filePath)) skipped++;
      else work.push({ chapterIdx: ci, lessonIdx: li, filePath, lesson });
    });
  });
  return { work, skipped };
}

function summarize(results: LessonResult[]): string {
  const ok = results.filter((r) => r.status === "ok").length;
  const failed = results.length - ok;
  const critiqued = results.filter((r) => r.critiqueAccepted).length;
  return `${ok} ok, ${failed} failed | ${critiqued} critique-accepted`;
}

async function main() {
  const { course, maxAttempts, concurrency, noFewShot } = parseArgs();
  const courseDir = join(DATA_DIR, course);
  initLogger("course-gen", course);

  const syllabus = loadSyllabus(course);
  mkdirSync(courseDir, { recursive: true });
  writeMeta(courseDir, syllabus);
  console.log(`Course: ${syllabus.course.title} (${course})`);

  const fewShot = noFewShot ? null : findFewShotExample(DATA_DIR, course);
  if (fewShot) console.log("Few-shot loaded");
  if (noFewShot) console.log("Few-shot disabled");

  const { work, skipped } = collectWork(syllabus, courseDir);
  console.log(`\n=== Generating (LangGraph, concurrency=${concurrency}) ===`);
  console.log(
    `Lessons: ${work.length + skipped} total, ${skipped} valid (skip), ${work.length} to generate`
  );
  if (work.length === 0) {
    console.log("Nothing to do.");
    return;
  }
  log("run-start", { total: work.length + skipped, skipped, toGenerate: work.length, concurrency });

  const config: CourseConfig = { syllabus, fewShot, courseDir, maxAttempts };
  const graph = buildCourseGraph();
  const t0 = Date.now();
  const { results } = await graph.invoke(
    { workItems: work, results: [] },
    { configurable: { ...config, max_concurrency: concurrency } }
  );

  console.log(
    `\nGeneration done in ${Math.round((Date.now() - t0) / 1000)}s — ${summarize(results as LessonResult[])}`
  );
  for (const r of (results as LessonResult[]).sort((a, b) =>
    a.lessonId.localeCompare(b.lessonId)
  )) {
    const flag = r.status === "ok" ? " ok " : "FAIL";
    console.log(
      `  ${flag}  ${r.lessonId}  ${r.attempts}att  ${r.critiqued ? (r.critiqueAccepted ? "critiqued" : "critique-kept") : "no-critique"}`
    );
  }
  log("run-summary", { results });

  printCost("Total");
  const { getLogPath } = await import("../shared/run-logger");
  console.log(`\nLog: ${getLogPath() ?? "n/a"}`);
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
