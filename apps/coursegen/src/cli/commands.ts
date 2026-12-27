import { getFlag, getNumFlag, hasFlag, type ParsedArgs } from "./args";
import {
  createRunLogger,
  printImageCost,
  printLlmCost,
  requireImages,
  requireLlm,
  workspaceFrom,
} from "../context";
import { generateSyllabus } from "../services/generate-syllabus";
import { generateLessons } from "../services/generate-lessons";
import { regenerateVocabulary } from "../services/regenerate-vocabulary";

import { generateIllustrations } from "../services/generate-illustrations";
import { runPipeline } from "../services/run-pipeline";
import { importCourse, packCourse } from "../services/archive";
import { resolve } from "node:path";

export interface Command {
  name: string;
  summary: string;
  usage: string;
  run: (args: ParsedArgs) => Promise<void>;
}

function requireCourse(args: ParsedArgs, usage: string): string {
  const course = getFlag(args.flags, "course");
  if (!course) {
    throw new UserError(`--course <slug> is required\n${usage}`);
  }
  return course;
}

/** 用户可修正的输入错误(打印 usage,不打印堆栈)。 */
export class UserError extends Error {}

export const commands: Command[] = [
  {
    name: "syllabus",
    summary: "生成课程大纲(阶段 1,需人工审阅)",
    usage:
      "coursegen syllabus --lang <language> [--learner Chinese] [--chapters 12] [--level '...'] [--no-profile]",
    run: async (args) => {
      const lang = getFlag(args.flags, "lang");
      if (!lang) throw new UserError("--lang <language> is required");
      const llm = requireLlm();
      await generateSyllabus(
        { llm, workspace: workspaceFrom(getFlag(args.flags, "workspace")) },
        {
          lang,
          learner: getFlag(args.flags, "learner", "Chinese"),
          chapters: getNumFlag(args.flags, "chapters", 12),
          level: getFlag(args.flags, "level", "beginner to intermediate"),
          noProfile: hasFlag(args.flags, "no-profile"),
        },
      );
      printLlmCost("Syllabus generation", llm);
    },
  },
  {
    name: "lessons",
    summary: "按大纲批量生成课时(article/dialogue/grammar/exercises)",
    usage:
      "coursegen lessons --course <slug> [--concurrency 50] [--max-attempts 3] [--no-fewshot]",
    run: async (args) => {
      const course = requireCourse(args, "coursegen lessons --course <slug>");
      const llm = requireLlm();
      const workspace = workspaceFrom(getFlag(args.flags, "workspace"));
      await generateLessons(
        {
          llm,
          workspace,
          logger: createRunLogger(workspace.root, "course-gen", course),
        },
        {
          course,
          maxAttempts: getNumFlag(args.flags, "max-attempts", 3),
          concurrency: getNumFlag(args.flags, "concurrency", 50),
          noFewShot: hasFlag(args.flags, "no-fewshot"),
        },
      );
      printLlmCost("Total", llm);
    },
  },
  {
    name: "vocabulary",
    summary: "重新生成课时词汇(tokenize → lemmatize → 去重 → enrich)",
    usage:
      "coursegen vocabulary --course <slug> [--start l01] [--dry-run] [--max-attempts 3]",
    run: async (args) => {
      const course = requireCourse(
        args,
        "coursegen vocabulary --course <slug>",
      );
      const llm = requireLlm();
      await regenerateVocabulary(
        { llm, workspace: workspaceFrom(getFlag(args.flags, "workspace")) },
        {
          course,
          start: getFlag(args.flags, "start") || undefined,
          dryRun: hasFlag(args.flags, "dry-run"),
          maxAttempts: getNumFlag(args.flags, "max-attempts", 3),
        },
      );
      printLlmCost("Total", llm);
    },
  },
  {
    name: "illustrations",
    summary: "生成课时插图 PNG(需 OPENROUTER_API_KEY)",
    usage:
      "coursegen illustrations --course <slug> [--chapters N] [--concurrency 3] [--force] [--regen-roster]",
    run: async (args) => {
      const course = requireCourse(
        args,
        "coursegen illustrations --course <slug>",
      );
      const llm = requireLlm();
      const images = requireImages();
      await generateIllustrations(
        {
          llm,
          images,
          workspace: workspaceFrom(getFlag(args.flags, "workspace")),
        },
        {
          course,
          chapters: getNumFlag(args.flags, "chapters", 999),
          concurrency: getNumFlag(args.flags, "concurrency", 3),
          force: hasFlag(args.flags, "force"),
          regenRoster: hasFlag(args.flags, "regen-roster"),
        },
      );
      printLlmCost("DeepSeek (scene synthesis + roster)", llm);
      printImageCost("OpenRouter (image generation)", images);
    },
  },
  {
    name: "pipeline",
    summary: "依次生成大纲（指定 --lang 时）、课时和词汇",
    usage:
      "coursegen pipeline --course <slug> [--lang <Language>] [--chapters 12]",
    run: async (args) => {
      const course = requireCourse(args, "coursegen pipeline --course <slug>");
      const llm = requireLlm();
      const workspace = workspaceFrom(getFlag(args.flags, "workspace"));
      await runPipeline(
        {
          llm,
          workspace,
          logger: createRunLogger(workspace.root, "course-gen", course),
        },
        {
          course,
          lang: getFlag(args.flags, "lang") || undefined,
          learner: getFlag(args.flags, "learner", "Chinese"),
          chapters: getNumFlag(args.flags, "chapters", 12),
          level: getFlag(args.flags, "level", "beginner to intermediate"),
          noProfile: hasFlag(args.flags, "no-profile"),
          maxAttempts: getNumFlag(args.flags, "max-attempts", 3),
          concurrency: getNumFlag(args.flags, "concurrency", 50),
        },
      );
      printLlmCost("Total", llm);
    },
  },
  {
    name: "import",
    summary: "导入课程包",
    usage: "coursegen import --from <zip>",
    run: async (args) => {
      const from = getFlag(args.flags, "from");
      if (!from) throw new UserError("--from <zip> is required");
      console.log(
        importCourse(workspaceFrom(getFlag(args.flags, "workspace")), from),
      );
    },
  },
  {
    name: "pack",
    summary: "打包课程为 zip(写入 --out,默认 ./out)",
    usage: "coursegen pack --course <slug> [--out <dir>] [--version 1.0.0]",
    run: async (args) => {
      const course = requireCourse(args, "coursegen pack --course <slug>");
      const outDir = getFlag(args.flags, "out", resolve(process.cwd(), "out"));
      console.log(
        packCourse(workspaceFrom(getFlag(args.flags, "workspace")), {
          course,
          outDir,
          version: getFlag(args.flags, "version", "1.0.0"),
        }),
      );
    },
  },
];
