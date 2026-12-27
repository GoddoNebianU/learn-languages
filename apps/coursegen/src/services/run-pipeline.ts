import { generateSyllabus } from "./generate-syllabus";
import { generateLessons } from "./generate-lessons";
import { regenerateVocabulary } from "./regenerate-vocabulary";

import type { LlmPort, RunLogger } from "../infra/ports";
import type { CourseWorkspace } from "../infra/workspace";

export interface PipelineOptions {
  course: string;
  /** 提供时触发步骤 1(新课程)。 */
  lang?: string;
  learner: string;
  chapters: number;
  level: string;
  noProfile: boolean;
  maxAttempts: number;
  concurrency: number;
}

export interface PipelineDeps {
  llm: LlmPort;
  workspace: CourseWorkspace;
  logger?: RunLogger;
}

export async function runPipeline(
  deps: PipelineDeps,
  opts: PipelineOptions,
): Promise<void> {
  const t0 = Date.now();
  const banner = (label: string) => {
    console.log(`\n${"=".repeat(60)}\n  ${label}\n${"=".repeat(60)}\n`);
  };

  if (!opts.lang && !deps.workspace.exists(opts.course)) {
    throw new Error(
      `syllabus.json not found for course "${opts.course}". ` +
        `Pass --lang "<Language>" to generate one first.`,
    );
  }

  if (opts.lang) {
    banner("Step 1: syllabus (needs human review)");
    await generateSyllabus(deps, {
      course: opts.course,
      lang: opts.lang,
      learner: opts.learner,
      chapters: opts.chapters,
      level: opts.level,
      noProfile: opts.noProfile,
    });
  }

  banner(`Step ${opts.lang ? 2 : 1}: lessons`);
  await generateLessons(deps, {
    course: opts.course,
    maxAttempts: opts.maxAttempts,
    concurrency: opts.concurrency,
    noFewShot: false,
  });

  banner(`Step ${opts.lang ? 3 : 2}: vocabulary`);
  await regenerateVocabulary(deps, {
    course: opts.course,
    dryRun: false,
    maxAttempts: opts.maxAttempts,
  });

  const mins = ((Date.now() - t0) / 60_000).toFixed(1);
  console.log(
    `\n${"=".repeat(60)}\n  Pipeline complete: ${opts.course} (${mins} min)\n${"=".repeat(60)}\n`,
  );
}
