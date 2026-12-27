/**
 * 用例:为课程课时重新生成词汇。
 *
 * 阶段 1 —— tokenize(提取 + LLM lemmatize)在所有目标课时 PARALLEL:
 * 无跨课时依赖,LLM adapter 的并发阀节流真实 API 负载。
 *
 * 阶段 2 —— 去重 + enrich + 写入严格按教学顺序 SEQUENTIAL:每课在
 * enrich 新词之前减去之前所有课累积的 lemma 集合。
 *
 * article/dialogue/grammar/exercises 永不被修改——结果经
 * workspace.updateLessonSection 合并回去。
 */
import type { LlmPort } from "../infra/ports";
import type { CourseWorkspace } from "../infra/workspace";
import type { LessonRef } from "../infra/workspace";
import {
  lemmatizeLesson,
  assembleVocabulary,
  type VocabularyPipelineDeps,
} from "../core/vocabulary/pipeline";
import { LemmaStore, lemmasOfVocabulary } from "../core/vocabulary/lemma-store";
import type { LemmatizedToken } from "../core/vocabulary/types";
import type { LessonFile } from "@lernu/course/lesson";

export interface RegenerateVocabularyOptions {
  course: string;
  /** 从该课时 id 开始重新生成;更早课时只读盘种子化累积集合。 */
  start?: string;
  dryRun: boolean;
  maxAttempts: number;
}

export interface VocabularyDeps {
  llm: LlmPort;
  workspace: CourseWorkspace;
}

export interface VocabularyRunSummary {
  regenerated: number;
  failed: number;
  cumulativeLemmas: number;
  elapsedMs: number;
}

export async function regenerateVocabulary(
  deps: VocabularyDeps,
  opts: RegenerateVocabularyOptions,
): Promise<VocabularyRunSummary> {
  const { llm, workspace } = deps;
  const courseDirMeta = workspace.readSyllabus(opts.course);
  const pipelineDeps: VocabularyPipelineDeps = {
    language: courseDirMeta.course.language,
    learnerLanguage: courseDirMeta.course.learnerLanguage,
  };

  const lessons = workspace.listLessonsOrdered(opts.course);
  if (lessons.length === 0) {
    throw new Error(
      `No lessons found for course "${opts.course}" (missing syllabus.json?)`,
    );
  }

  const startIndex = opts.start
    ? lessons.findIndex((l) => l.id === opts.start)
    : 0;
  if (opts.start && startIndex < 0) {
    throw new Error(
      `--start lesson "${opts.start}" not found. Available: ${lessons.map((l) => l.id).join(", ")}`,
    );
  }

  const seed = lessons.slice(0, startIndex);
  const regen = lessons.slice(startIndex);
  console.log(
    `Course: ${courseDirMeta.course.title} (${opts.course}) — ${pipelineDeps.language} → ${pipelineDeps.learnerLanguage}`,
  );
  console.log(
    `Mode: ${opts.dryRun ? "DRY-RUN (no writes)" : "WRITE"} | start at ${lessons[startIndex].id} | ${regen.length} to regenerate\n`,
  );

  const t0 = Date.now();

  console.log(`Phase 1: parallel tokenize (${regen.length} lessons)...`);
  const { tokenized, failed: tokenizeFailed } = await tokenizePhase(
    llm,
    opts.course,
    regen,
    workspace,
    pipelineDeps,
    opts.maxAttempts,
  );
  console.log(
    `  tokenize done in ${Math.round((Date.now() - t0) / 1000)}s — ${tokenized.size} ok, ${tokenizeFailed.size} failed\n`,
  );

  console.log("Phase 2: sequential dedup + enrich + write...");
  const store = new LemmaStore();
  for (const ref of seed) {
    const lesson = workspace.readLesson(opts.course, ref.id);
    if (lesson) store.addLemmas(lemmasOfVocabulary(lesson));
  }

  let regenerated = 0;
  let failed = tokenizeFailed.size;
  for (const ref of regen) {
    const lemmatized = tokenized.get(ref.id);
    if (!lemmatized) continue;
    const lesson = workspace.readLesson(opts.course, ref.id);
    if (!lesson) {
      failed++;
      continue;
    }

    try {
      const priorSize = store.size;
      const vocab = await retry(
        `${ref.id} enrich`,
        () =>
          assembleVocabulary(
            llm,
            lesson,
            lemmatized,
            store.snapshot(),
            pipelineDeps,
          ),
        opts.maxAttempts,
      );
      if (!opts.dryRun) {
        workspace.updateLessonSection(opts.course, ref.id, "vocabulary", {
          items: vocab,
        });
      }
      store.addLemmas(vocab.map((v) => v.word));
      regenerated++;
      console.log(
        `  ${opts.dryRun ? "DRY " : " OK "}  ${ref.id}  ${vocab.length} new words (cumulative ${store.size}, prior ${priorSize})`,
      );
    } catch (err) {
      failed++;
      console.error(
        `  FAIL  ${ref.id}  ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const elapsedMs = Date.now() - t0;
  console.log(
    `\nDone in ${Math.round(elapsedMs / 1000)}s — ${regenerated} regenerated, ${failed} failed, cumulative ${store.size} lemmas`,
  );
  return { regenerated, failed, cumulativeLemmas: store.size, elapsedMs };
}

async function tokenizePhase(
  llm: LlmPort,
  courseSlug: string,
  lessons: LessonRef[],
  workspace: CourseWorkspace,
  deps: VocabularyPipelineDeps,
  maxAttempts: number,
): Promise<{ tokenized: Map<string, LemmatizedToken[]>; failed: Set<string> }> {
  const tokenized = new Map<string, LemmatizedToken[]>();
  const failed = new Set<string>();
  await Promise.all(
    lessons.map(async (ref) => {
      const lesson: LessonFile | null = workspace.readLesson(
        courseSlug,
        ref.id,
      );
      if (!lesson) {
        failed.add(ref.id);
        console.error(`  SKIP  ${ref.id}  (unreadable)`);
        return;
      }
      try {
        const lemmas = await retry(
          `${ref.id} tokenize`,
          () => lemmatizeLesson(llm, lesson, deps),
          maxAttempts,
        );
        tokenized.set(ref.id, lemmas);
        console.log(`  TOK   ${ref.id}  ${lemmas.length} tokens`);
      } catch {
        failed.add(ref.id);
      }
    }),
  );
  return { tokenized, failed };
}

async function retry<T>(
  label: string,
  fn: () => Promise<T>,
  maxAttempts: number,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      console.error(
        `    ${label} attempt ${attempt}/${maxAttempts} failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
  throw lastError;
}
