/**
 * Default course generation pipeline.
 *
 * Chains steps 2→3→4 (and optionally 1→2→3→4 for new courses) so nobody
 * accidentally runs only lesson generation and ships a course without
 * vocabulary extraction or gender inference.
 *
 * Step architecture (see AGENTS.md "模块架构"):
 *   1. generate-syllabus.ts   — syllabus.json (one-time, human-reviewed)
 *   2. generate-course.ts     — lesson JSON: article/dialogue/grammar/exercises
 *   3. generate-vocabulary.ts — vocabulary: tokenize → lemmatize → dedup → enrich
 *   4. infer-genders.ts        — speaker/narrator gender inference (global)
 *   5. generate-illustrations  — PNG illustrations (opt-in, not in default)
 *
 * Step 1 is OPT-IN (--lang flag): syllabus design is a one-time creative act
 * that should be human-reviewed before generating 48 lessons from it. Steps
 * 2-3-4 are mechanical and always safe to re-run (idempotent or overwrite).
 *
 * Step 5 is excluded from the default: image generation costs money and is
 * not needed for content correctness.
 *
 * Usage:
 *   # Existing course (steps 2→3→4):
 *   DEEPSEEK_API_KEY=REDACTED
 *
 *   # New course (steps 1→2→3→4):
 *   DEEPSEEK_API_KEY=REDACTED
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const COURSES_DIR = join(__dirname, "..", "..", "src", "data", "courses");

interface StepConfig {
  readonly script: string;
  readonly label: string;
  readonly args: string[];
}

function parseArgs(): { course: string; lang: string | null; chapters: number } {
  const args = process.argv.slice(2);
  const get = (key: string): string | undefined => {
    const i = args.indexOf(`--${key}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const course = get("course");
  const lang = get("lang") ?? null;
  const chapters = parseInt(get("chapters") ?? "12", 10);

  if (!course) {
    console.error(
      "Usage: npx tsx scripts/course-gen/generate-all.ts --course <slug> [--lang <Lang>] [--chapters 12]"
    );
    console.error("  --course  course slug (required, e.g. uyghur2)");
    console.error("  --lang    target language for new course (triggers step 1)");
    console.error("  --chapters  number of chapters for step 1 (default 12)");
    process.exit(1);
  }
  return { course, lang, chapters };
}

function buildSteps(opts: { course: string; lang: string | null; chapters: number }): StepConfig[] {
  const { course, lang, chapters } = opts;
  const steps: StepConfig[] = [];

  if (lang) {
    steps.push({
      script: "generate-syllabus.ts",
      label: "Step 1: generate-syllabus.ts",
      args: ["--lang", lang, "--chapters", String(chapters)],
    });
  }

  const offset = lang ? 2 : 1;
  steps.push(
    {
      script: "generate-course.ts",
      label: `Step ${offset}: generate-course.ts`,
      args: ["--course", course],
    },
    {
      script: "generate-vocabulary.ts",
      label: `Step ${offset + 1}: generate-vocabulary.ts`,
      args: ["--course", course],
    },
    {
      script: "infer-genders.ts",
      label: `Step ${offset + 2}: infer-genders.ts (global)`,
      args: [],
    }
  );

  return steps;
}

function verifySyllabus(course: string): void {
  const syllabusPath = join(COURSES_DIR, course, "syllabus.json");
  if (!existsSync(syllabusPath)) {
    console.error(`\nFAIL: syllabus.json not found at ${syllabusPath}`);
    console.error(
      `Run step 1 first: npx tsx scripts/course-gen/generate-syllabus.ts --lang <Lang>`
    );
    process.exit(1);
  }
  const raw = JSON.parse(readFileSync(syllabusPath, "utf8")) as { id?: string };
  if (raw.id !== course) {
    console.error(`\nFAIL: syllabus.id ("${raw.id}") does not match --course ("${course}")`);
    console.error(`Fix: either rename the directory or use --course ${raw.id}`);
    process.exit(1);
  }
}

function runStep(step: StepConfig): void {
  const scriptPath = join(__dirname, step.script);
  console.log(`\n${"=".repeat(60)}`);
  console.log(`  ${step.label}`);
  console.log(`${"=".repeat(60)}\n`);

  const result = spawnSync("npx", ["tsx", scriptPath, ...step.args], {
    stdio: "inherit",
    env: process.env,
  });

  if (result.status !== 0) {
    const resume = step.args.length > 0 ? `${step.script} ${step.args.join(" ")}` : step.script;
    console.error(`\nFAIL at ${step.label} (exit code ${result.status})`);
    console.error(`Resume from this step: npx tsx scripts/course-gen/${resume}`);
    process.exit(result.status ?? 1);
  }
}

function main(): void {
  const opts = parseArgs();

  if (!opts.lang) {
    verifySyllabus(opts.course);
  }

  const steps = buildSteps(opts);
  const t0 = Date.now();

  for (const step of steps) {
    runStep(step);
  }

  const mins = ((Date.now() - t0) / 60_000).toFixed(1);
  console.log(`\n${"=".repeat(60)}`);
  console.log(`  Pipeline complete: ${opts.course} (${mins} min)`);
  console.log(`${"=".repeat(60)}\n`);
}

main();
