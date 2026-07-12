import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { callDeepSeek, stripMarkdownJson, critiqueAndRevise, printCost } from "./deepseek-client";
import { syllabusSchema, lessonFileSchema, type Syllabus, type WorkItem, type LessonFile } from "./course-types";
import { lessonFileName, buildLessonPrompt, buildCritiquePrompt } from "./course-prompt";
import { validateScript, parseLesson, isLessonValid, findFewShotExample } from "./course-validate";
import { initLogger, log } from "./course-logger";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses");

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (key: string, fallback = ""): string => {
    const i = args.indexOf(`--${key}`);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const course = get("course");
  const phase = get("phase", "all");
  const genConcurrency = parseInt(get("gen-concurrency", "40"), 10);
  const critConcurrency = parseInt(get("crit-concurrency", "5"), 10);
  const limit = parseInt(get("limit", "0"), 10) || 999;
  if (!course) {
    console.error("Usage: npx tsx generate-course.ts --course <slug> [--phase all|generate|critique] [--gen-concurrency 40] [--crit-concurrency 5] [--limit N]");
    process.exit(1);
  }
  return { course, phase, genConcurrency, critConcurrency, limit };
}

export function loadSyllabus(courseSlug: string): Syllabus {
  const syllabusPath = join(DATA_DIR, courseSlug, "syllabus.json");
  if (!existsSync(syllabusPath)) {
    console.error(`syllabus.json not found: ${syllabusPath}`);
    process.exit(1);
  }
  const syllabus = syllabusSchema.parse(JSON.parse(readFileSync(syllabusPath, "utf8")));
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
      lessons: ch.lessons.map((l) => ({ id: l.id, file: lessonFileName(l.id, l.title) })),
    })),
  };
  writeFileSync(join(courseDir, "meta.json"), JSON.stringify(meta, null, 2) + "\n", "utf8");
  log("meta-written", { course: syllabus.id });
}

async function runBatch<T>(items: T[], concurrency: number, fn: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += concurrency) {
    await Promise.all(items.slice(i, i + concurrency).map(fn));
  }
}

async function phase1Generate(syllabus: Syllabus, courseDir: string, fewShot: string | null, concurrency: number) {
  console.log(`\n=== Phase 1: Generate (thinking OFF, concurrency=${concurrency}) ===`);
  const script = syllabus.languageAnalysis.script;
  const enforcement = syllabus.languageAnalysis.scriptEnforcement;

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

  console.log(`Lessons: ${workItems.length + skipped} total, ${skipped} valid (skip), ${workItems.length} to generate`);
  log("phase1-start", { total: workItems.length + skipped, skipped, toGenerate: workItems.length });

  let done = 0;
  let ok = 0;
  let fail = 0;

  await runBatch(workItems, concurrency, async (wi) => {
    const t0 = Date.now();
    let feedback = "";
    for (let attempt = 0; attempt <= 2; attempt++) {
      try {
        const prompt = buildLessonPrompt(syllabus, wi.chapterIdx, wi.lessonIdx, fewShot, feedback || undefined);
        const { content } = await callDeepSeek(
          [
            { role: "system", content: `你是一位语言教材编写专家，只返回 JSON。${enforcement}` },
            { role: "user", content: prompt },
          ],
          { jsonMode: true, thinking: false, temperature: 0.4 },
        );

        const lesson = parseLesson(content);
        if (!lesson) {
          feedback = "JSON 解析失败";
          log("phase1-validate", { lesson: wi.lesson.id, attempt, status: "parse-fail" });
          continue;
        }

        const scriptErr = validateScript(lesson, script);
        if (scriptErr) {
          feedback = scriptErr;
          log("phase1-validate", { lesson: wi.lesson.id, attempt, status: "script-fail", error: scriptErr });
          continue;
        }

        writeFileSync(wi.filePath, JSON.stringify(lesson, null, 2) + "\n", "utf8");
        ok++;
        const dur = Date.now() - t0;
        log("phase1-done", { lesson: wi.lesson.id, attempt, durationMs: dur, status: "ok" });
        console.log(`[${done + 1}/${workItems.length}] ${wi.lesson.id} OK (${dur}ms)`);
        done++;
        return;
      } catch (err) {
        feedback = err instanceof Error ? err.message : String(err);
        log("phase1-error", { lesson: wi.lesson.id, attempt, error: feedback });
      }
    }
    fail++;
    done++;
    console.error(`[${done}/${workItems.length}] ${wi.lesson.id} FAILED`);
    log("phase1-done", { lesson: wi.lesson.id, status: "failed" });
  });

  console.log(`Phase 1 done: ${ok} ok, ${fail} failed, ${skipped} skipped`);
  log("phase1-summary", { ok, failed: fail, skipped });
}

function loadCritiqueState(courseDir: string): Set<string> {
  const statePath = join(courseDir, ".critique-state.json");
  if (!existsSync(statePath)) return new Set();
  try {
    const data = JSON.parse(readFileSync(statePath, "utf8"));
    return new Set(data.critiqued ?? []);
  } catch {
    return new Set();
  }
}

function saveCritiqueState(courseDir: string, critiqued: Set<string>) {
  writeFileSync(
    join(courseDir, ".critique-state.json"),
    JSON.stringify({ critiqued: [...critiqued] }, null, 2) + "\n",
    "utf8",
  );
}

async function phase2Critique(syllabus: Syllabus, courseDir: string, concurrency: number, limit: number) {
  console.log(`\n=== Phase 2: Critique (v4-pro) + Revise (v4-flash), concurrency=${concurrency}, limit=${limit} ===`);
  const script = syllabus.languageAnalysis.script;
  const critiquePrompt = buildCritiquePrompt(syllabus);
  const critiqued = loadCritiqueState(courseDir);

  const allItems: WorkItem[] = [];
  syllabus.chapters.forEach((ch, ci) => {
    ch.lessons.forEach((lesson, li) => {
      const filePath = join(courseDir, lessonFileName(lesson.id, lesson.title));
      if (existsSync(filePath) && !critiqued.has(lesson.id)) {
        allItems.push({ chapterIdx: ci, lessonIdx: li, filePath, lesson });
      }
    });
  });

  const workItems = allItems.slice(0, limit);
  console.log(`Lessons: ${allItems.length} pending, ${critiqued.size} done, processing ${workItems.length}`);
  log("phase2-start", { pending: allItems.length, done: critiqued.size, processing: workItems.length });

  if (workItems.length === 0) {
    console.log("All lessons already critiqued.");
    return;
  }

  let done = 0;
  let improved = 0;
  let kept = 0;

  await runBatch(workItems, concurrency, async (wi) => {
    const t0 = Date.now();
    try {
      const original = readFileSync(wi.filePath, "utf8");
      const revised = await critiqueAndRevise(original, critiquePrompt);
      const revisedLesson = parseLesson(revised);

      if (revisedLesson && !validateScript(revisedLesson, script)) {
        writeFileSync(wi.filePath, JSON.stringify(revisedLesson, null, 2) + "\n", "utf8");
        improved++;
        log("phase2-done", { lesson: wi.lesson.id, status: "improved", durationMs: Date.now() - t0 });
        console.log(`[${done + 1}/${workItems.length}] ${wi.lesson.id} improved (${Date.now() - t0}ms)`);
      } else {
        kept++;
        log("phase2-done", { lesson: wi.lesson.id, status: "kept-original" });
        console.log(`[${done + 1}/${workItems.length}] ${wi.lesson.id} kept original`);
      }
      critiqued.add(wi.lesson.id);
      saveCritiqueState(courseDir, critiqued);
    } catch (err) {
      kept++;
      log("phase2-done", { lesson: wi.lesson.id, status: "error", error: err instanceof Error ? err.message : String(err) });
      console.error(`[${done + 1}/${workItems.length}] ${wi.lesson.id} failed, kept original`);
    }
    done++;
  });

  console.log(`Phase 2 done: ${improved} improved, ${kept} kept, ${critiqued.size}/${allItems.length + critiqued.size - workItems.length + critiqued.size} total critiqued`);
  log("phase2-summary", { improved, kept, totalCritiqued: critiqued.size });
}

async function main() {
  const { course, phase, genConcurrency, critConcurrency, limit } = parseArgs();
  const courseDir = join(DATA_DIR, course);
  initLogger(course);

  const syllabus = loadSyllabus(course);
  mkdirSync(courseDir, { recursive: true });
  writeMeta(courseDir, syllabus);
  console.log(`Course: ${syllabus.course.title} (${course})`);

  const fewShot = findFewShotExample(DATA_DIR, course);
  if (fewShot) console.log("Few-shot example loaded");

  if (phase === "all" || phase === "generate") {
    await phase1Generate(syllabus, courseDir, fewShot, genConcurrency);
  }

  if (phase === "all" || phase === "critique") {
    await phase2Critique(syllabus, courseDir, critConcurrency, limit);
  }

  printCost("Total");
  const { getLogPath } = await import("./course-logger");
  console.log(`\nLog: ${getLogPath() ?? "n/a"}`);
}

// ESM entry-point guard — allows importing loadSyllabus without side effects.
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(e); process.exit(1); });
}