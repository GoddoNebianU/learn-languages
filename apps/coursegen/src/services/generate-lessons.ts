import { parseLessonContent } from "@lernu/course/lesson";
import { linguisticCritiqueAndRevise } from "../core/critique";
import { buildLessonPromptParts } from "../core/prompts/lesson-prompt";
import { runBatch } from "./batch";
import type { LlmPort, RunLogger } from "../infra/ports";
import { CourseWorkspace } from "../infra/workspace";
import type { Syllabus, WorkItem } from "@lernu/course/syllabus";

interface LessonResult {
  lessonId: string;
  status: "ok" | "failed";
  attempts: number;
  critiqueAccepted: boolean;
}
export interface GenerateLessonsOptions {
  course: string;
  maxAttempts: number;
  concurrency: number;
  noFewShot: boolean;
}

export interface LessonGenDeps {
  llm: LlmPort;
  workspace: CourseWorkspace;
  logger?: RunLogger;
}

export async function generateLessons(
  deps: LessonGenDeps,
  opts: GenerateLessonsOptions,
): Promise<LessonResult[]> {
  const { llm, workspace, logger } = deps;
  const syllabus = workspace.readSyllabus(opts.course);
  console.log(`Course: ${syllabus.course.title} (${opts.course})`);

  const fewShot = opts.noFewShot
    ? null
    : findFewShotExample(workspace, opts.course);
  if (fewShot) console.log("Few-shot loaded");
  if (opts.noFewShot) console.log("Few-shot disabled");

  const { work, skipped } = collectWork(workspace, syllabus);
  console.log(`\n=== Generating (concurrency=${opts.concurrency}) ===`);
  console.log(
    `Lessons: ${work.length + skipped} total, ${skipped} valid (skip), ${work.length} to generate`,
  );
  if (work.length === 0) {
    console.log("Nothing to do.");
    return [];
  }
  logger?.log("run-start", {
    total: work.length + skipped,
    skipped,
    toGenerate: work.length,
    concurrency: opts.concurrency,
  });

  const t0 = Date.now();
  const summary: LessonResult[] = [];
  await runBatch(
    work,
    opts.concurrency,
    async ({ chapterIdx, lessonIdx, lessonId }) => {
      let feedback: string | undefined;
      for (let attempts = 1; attempts <= opts.maxAttempts; attempts++) {
        const { system, user } = buildLessonPromptParts(
          syllabus,
          chapterIdx,
          lessonIdx,
          fewShot,
          feedback,
        );
        let draft;
        try {
          const { content } = await llm.call(
            [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
            {
              model: "deepseek-flash",
              jsonMode: true,
              thinking: false,
              temperature: 0.4,
            },
          );
          draft = parseLessonContent(content);
        } catch (error) {
          logger?.log("generation-error", {
            lessonId,
            attempts,
            error: String(error),
          });
        }
        if (!draft) {
          feedback = "上次输出 JSON 解析失败，请严格返回合法 JSON。";
          continue;
        }
        let revised = null;
        try {
          revised = parseLessonContent(
            await linguisticCritiqueAndRevise(
              llm,
              JSON.stringify(draft),
              syllabus.course.language,
            ),
          );
        } catch (error) {
          logger?.log("critique-error", { lessonId, error: String(error) });
        }
        workspace.writeLesson(opts.course, lessonId, revised ?? draft);
        summary.push({
          lessonId,
          status: "ok",
          attempts,
          critiqueAccepted: !!revised,
        });
        return;
      }
      summary.push({
        lessonId,
        status: "failed",
        attempts: opts.maxAttempts,
        critiqueAccepted: false,
      });
    },
  );
  console.log(
    `\nGeneration done in ${Math.round((Date.now() - t0) / 1000)}s — ${summarize(summary)}`,
  );
  for (const r of summary.sort((a, b) =>
    a.lessonId.localeCompare(b.lessonId),
  )) {
    const flag = r.status === "ok" ? " ok " : "FAIL";
    console.log(
      `  ${flag}  ${r.lessonId}  ${r.attempts}att  ${r.status === "ok" ? (r.critiqueAccepted ? "critiqued" : "critique-kept") : "no-critique"}`,
    );
  }
  logger?.log("run-summary", { results: summary });
  if (summary.some((r) => r.status === "failed"))
    throw new Error(summarize(summary));
  return summary;
}

function collectWork(
  workspace: CourseWorkspace,
  syllabus: Syllabus,
): {
  work: WorkItem[];
  skipped: number;
} {
  const work: WorkItem[] = [];
  let skipped = 0;
  syllabus.chapters.forEach((ch, ci) => {
    ch.lessons.forEach((lesson, li) => {
      if (workspace.isLessonValid(syllabus.id, lesson.id)) skipped++;
      else
        work.push({
          chapterIdx: ci,
          lessonIdx: li,
          lessonId: lesson.id,
          lesson,
        });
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

/**
 * 启发式检索 few-shot 样本:从工作区其他课程取第一课,拼出质量参考。
 * 解析/读取失败时返回 null,调用方降级到无示例 prompt。
 */
function findFewShotExample(
  workspace: CourseWorkspace,
  courseSlug: string,
): string | null {
  try {
    for (const slug of workspace.listCourses()) {
      if (slug === courseSlug || slug.startsWith("_")) continue;
      const first = workspace.listLessonsOrdered(slug)[0];
      if (!first) continue;
      const lesson = workspace.readLesson(slug, first.id);
      if (!lesson) continue;

      const parts: string[] = [
        "## 质量参考（来自现有课程，请达到或超过此质量水平）",
      ];
      if (lesson.article?.paragraphs) {
        const flat = lesson.article.paragraphs
          .map((p) => p.join(" "))
          .join("\n\n");
        parts.push(`文章示例: ${flat.slice(0, 200)}`);
      }
      if (lesson.dialogue?.lines)
        parts.push(
          `对话示例: ${JSON.stringify(lesson.dialogue.lines.slice(0, 3))}`,
        );
      if (lesson.vocabulary?.items)
        parts.push(
          `词汇示例: ${JSON.stringify(lesson.vocabulary.items.slice(0, 3))}`,
        );
      if (lesson.grammar?.body)
        parts.push(`语法示例: ${lesson.grammar.body.slice(0, 300)}`);
      return parts.join("\n");
    }
  } catch {
    return null;
  }
  return null;
}
