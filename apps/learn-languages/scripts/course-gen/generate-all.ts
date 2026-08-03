/**
 * 默认课程生成管线。
 *
 * 链式执行步骤 2→3→4（新课程则为 1→2→3→4），防止有人只跑了课时生成
 * 就发布了没有词汇提取或性别推断的课程。
 *
 * 步骤架构（见 AGENTS.md「模块架构」）：
 *   1. generate-syllabus.ts   — syllabus.json（一次性，需人工审阅）
 *   2. generate-course.ts     — 课时 JSON：article/dialogue/grammar/exercises
 *   3. generate-vocabulary.ts — 词汇：tokenize → lemmatize → 去重 → enrich
 *   4. infer-genders.ts        — 说话人/旁白性别推断（全局）
 *   5. generate-illustrations  — PNG 插图（可选，不在默认流程中）
 *
 * 步骤 1 是 OPT-IN（--lang 标志）：大纲设计是一次性创意行为，应该在
 * 据此生成 48 课之前经人工审阅。步骤 2-3-4 是机械的，总是可以安全
 * 重跑（幂等或覆盖）。
 *
 * 步骤 5 不在默认流程中：生图要花钱，且不影响内容正确性。
 *
 * 用法：
 *   # 已有课程（步骤 2→3→4）：
 *   DEEPSEEK_API_KEY=REDACTED
 *
 *   # 新课程（步骤 1→2→3→4）：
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
