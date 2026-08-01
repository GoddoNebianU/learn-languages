/**
 * Regenerate vocabulary for every lesson of a course in two phases.
 *
 * Phase 1 — tokenize (extract + LLM lemmatize) runs in PARALLEL across all
 * target lessons: it has no cross-lesson dependency, so all lessons are
 * fanned out at once and the DeepSeek client's concurrency valve throttles
 * the real API load.
 *
 * Phase 2 — dedup + enrich + write runs STRICTLY SEQUENTIALLY in teaching
 * order: each lesson subtracts the accumulated lemma set of every earlier
 * lesson before enriching its new words, so it depends on all predecessors.
 *
 * Article, dialogue, grammar and exercises are never touched — results merge
 * back via updateLessonSection, which preserves every other section.
 *
 * Usage:
 *   npx tsx scripts/course-gen/generate-vocabulary.ts --course uyghur [--start l10] [--dry-run] [--max-attempts 3]
 *
 * --start: regenerate from this lesson id onward; earlier lessons are read
 *          from disk only (to seed the cumulative lemma set), so reruns are
 *          idempotent and resumable. Default: first lesson.
 * --dry-run: compute and report, write nothing.
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { printCost } from "../shared/llm-client";
import {
  listLessonsOrdered,
  readLesson,
  updateLessonSection,
  type LessonRef,
} from "./shared/lesson-io";
import {
  lemmatizeLesson,
  assembleVocabulary,
  type VocabularyPipelineDeps,
} from "./vocabulary/pipeline";
import { LemmaStore, lemmasOfVocabulary } from "./vocabulary/lemma-store";
import type { LemmatizedToken } from "./vocabulary/types";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses");

interface CourseMeta {
  course: { language: string; learnerLanguage: string; title: string };
}

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (key: string, fallback = ""): string => {
    const i = args.indexOf(`--${key}`);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const course = get("course");
  if (!course) {
    console.error(
      "Usage: npx tsx scripts/course-gen/generate-vocabulary.ts --course <slug> [--start l01] [--dry-run] [--max-attempts 3]"
    );
    process.exit(1);
  }
  return {
    course,
    start: get("start"),
    dryRun: args.includes("--dry-run"),
    maxAttempts: parseInt(get("max-attempts", "3"), 10),
  };
}

function loadCourseLanguages(courseDir: string): CourseMeta["course"] {
  return (JSON.parse(readFileSync(join(courseDir, "meta.json"), "utf8")) as CourseMeta).course;
}

async function retry<T>(label: string, fn: () => Promise<T>, maxAttempts: number): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      console.error(
        `    ${label} attempt ${attempt}/${maxAttempts} failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  throw lastError;
}

async function tokenizePhase(
  lessons: LessonRef[],
  deps: VocabularyPipelineDeps,
  maxAttempts: number
): Promise<{ tokenized: Map<string, LemmatizedToken[]>; failed: Set<string> }> {
  const tokenized = new Map<string, LemmatizedToken[]>();
  const failed = new Set<string>();
  await Promise.all(
    lessons.map(async (ref) => {
      const lesson = readLesson(ref.path);
      if (!lesson) {
        failed.add(ref.id);
        console.error(`  SKIP  ${ref.id}  (unreadable: ${ref.path})`);
        return;
      }
      try {
        const lemmas = await retry(
          `${ref.id} tokenize`,
          () => lemmatizeLesson(lesson, deps),
          maxAttempts
        );
        tokenized.set(ref.id, lemmas);
        console.log(`  TOK   ${ref.id}  ${lemmas.length} tokens`);
      } catch {
        failed.add(ref.id);
      }
    })
  );
  return { tokenized, failed };
}

async function main() {
  const { course, start, dryRun, maxAttempts } = parseArgs();
  const courseDir = join(DATA_DIR, course);
  const { language, learnerLanguage, title } = loadCourseLanguages(courseDir);
  const deps: VocabularyPipelineDeps = { language, learnerLanguage };

  const lessons = listLessonsOrdered(courseDir);
  if (lessons.length === 0) {
    console.error(`No lessons found (missing meta.json?) in ${courseDir}`);
    process.exit(1);
  }

  const startIndex = start ? lessons.findIndex((l) => l.id === start) : 0;
  if (start && startIndex < 0) {
    console.error(
      `--start lesson "${start}" not found. Available: ${lessons.map((l) => l.id).join(", ")}`
    );
    process.exit(1);
  }

  const seed = lessons.slice(0, startIndex);
  const regen = lessons.slice(startIndex);
  console.log(`Course: ${title} (${course}) — ${language} → ${learnerLanguage}`);
  console.log(
    `Mode: ${dryRun ? "DRY-RUN (no writes)" : "WRITE"} | start at ${lessons[startIndex].id} | ${regen.length} to regenerate\n`
  );

  const t0 = Date.now();

  console.log(`Phase 1: parallel tokenize (${regen.length} lessons)...`);
  const { tokenized, failed: tokenizeFailed } = await tokenizePhase(regen, deps, maxAttempts);
  console.log(
    `  tokenize done in ${Math.round((Date.now() - t0) / 1000)}s — ${tokenized.size} ok, ${tokenizeFailed.size} failed\n`
  );

  console.log("Phase 2: sequential dedup + enrich + write...");
  const store = new LemmaStore();
  for (const ref of seed) {
    const lesson = readLesson(ref.path);
    if (lesson) store.addLemmas(lemmasOfVocabulary(lesson));
  }

  let regenerated = 0;
  let failed = tokenizeFailed.size;
  for (const ref of regen) {
    const lemmatized = tokenized.get(ref.id);
    if (!lemmatized) continue;
    const lesson = readLesson(ref.path);
    if (!lesson) {
      failed++;
      continue;
    }

    try {
      const priorSize = store.size;
      const vocab = await retry(
        `${ref.id} enrich`,
        () => assembleVocabulary(lesson, lemmatized, store.snapshot(), deps),
        maxAttempts
      );
      if (!dryRun) updateLessonSection(ref.path, "vocabulary", { items: vocab });
      store.addLemmas(vocab.map((v) => v.word));
      regenerated++;
      console.log(
        `  ${dryRun ? "DRY " : " OK "}  ${ref.id}  ${vocab.length} new words (cumulative ${store.size}, prior ${priorSize})`
      );
    } catch (err) {
      failed++;
      console.error(`  FAIL  ${ref.id}  ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log(
    `\nDone in ${Math.round((Date.now() - t0) / 1000)}s — ${regenerated} regenerated, ${failed} failed, cumulative ${store.size} lemmas`
  );
  printCost("Total");
  process.exit(0);
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
