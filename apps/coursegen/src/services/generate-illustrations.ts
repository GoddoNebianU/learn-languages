import { runBatch } from "./batch";
/**
 * 用例:为课程课时生成插图(每课 dialogue + article 两张)。
 *
 * 0.(一次性)构建或加载课程级角色名册,让每个具名说话人跨课时外貌稳定。
 * 1. 跳过 PNG 已存在的目标(幂等,除非 --force)。
 * 2. 从名册提取本课角色表。
 * 3. LLM 合成英文场景描述(显式 cast:正确人数、正确性别)。
 * 4. 场景 + 角色外貌 + 固定风格 → 图片 prompt → FLUX → PNG 落盘工作区。
 */
import {
  buildImagePrompt,
  buildScenePrompt,
  extractCast,
  type CastMember,
  type IllustrationTarget,
} from "../core/prompts/illustration-prompt";
import {
  buildRosterPrompt,
  collectSpeakersFromLessons,
  parseRosterResponse,
  rosterStats,
  type CharacterRoster,
} from "../core/roster";
import { stripMarkdownJson } from "../core/text";
import type { LlmPort, ImagePort } from "../infra/ports";
import type { CourseWorkspace } from "../infra/workspace";

const TARGETS: IllustrationTarget[] = ["dialogue", "article"];

export interface GenerateIllustrationsOptions {
  course: string;
  chapters: number;
  concurrency: number;
  force: boolean;
  regenRoster: boolean;
}

export interface IllustrationDeps {
  llm: LlmPort;
  images: ImagePort;
  workspace: CourseWorkspace;
}

interface TargetWorkItem {
  chapterIdx: number;
  lessonIdx: number;
  lessonId: string;
  target: IllustrationTarget;
}

export async function generateIllustrations(
  deps: IllustrationDeps,
  opts: GenerateIllustrationsOptions,
): Promise<{ ok: number; failed: number; skipped: number }> {
  const { workspace } = deps;
  const syllabus = workspace.readSyllabus(opts.course);
  console.log(`Course: ${syllabus.course.title} (${opts.course})`);

  const roster = await ensureRoster(deps, syllabus, opts);
  const stats = rosterStats(roster);
  console.log(
    `Character roster: ${stats.count} characters (${stats.names.join(", ") || "none"})`,
  );

  const { items, skipped } = buildWorkItems(workspace, syllabus, opts);
  console.log(
    `Targets: ${items.length + skipped} total, ${skipped} done (skip), ${items.length} to generate`,
  );
  if (items.length === 0) {
    console.log(
      "All illustrations already generated. Use --force to regenerate.",
    );
    return { ok: 0, failed: 0, skipped };
  }

  let ok = 0;
  let fail = 0;
  await runBatch(items, opts.concurrency, async (wi, i) => {
    try {
      await generateOne(deps, syllabus, roster, wi, i, items.length);
      ok++;
    } catch (err) {
      fail++;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(
        `[${i + 1}/${items.length}] ${wi.lessonId}-${wi.target} FAILED: ${msg}`,
      );
    }
  });

  console.log(`\nDone: ${ok} ok, ${fail} failed, ${skipped} skipped`);
  return { ok, failed: fail, skipped };
}

function buildWorkItems(
  workspace: CourseWorkspace,
  syllabus: ReturnType<CourseWorkspace["readSyllabus"]>,
  opts: GenerateIllustrationsOptions,
): { items: TargetWorkItem[]; skipped: number } {
  const items: TargetWorkItem[] = [];
  let skipped = 0;
  const chapterLimit = Math.min(opts.chapters, syllabus.chapters.length);
  const existing = new Set(workspace.listIllustrations(opts.course));

  for (let ci = 0; ci < chapterLimit; ci++) {
    const chapter = syllabus.chapters[ci];
    for (let li = 0; li < chapter.lessons.length; li++) {
      const lesson = chapter.lessons[li];
      if (!workspace.isLessonValid(opts.course, lesson.id)) {
        skipped++;
        continue;
      }
      for (const target of TARGETS) {
        const fileName = `${lesson.id}-${target}.png`;
        if (!opts.force && existing.has(fileName)) {
          skipped++;
          continue;
        }
        items.push({
          chapterIdx: ci,
          lessonIdx: li,
          lessonId: lesson.id,
          target,
        });
      }
    }
  }
  return { items, skipped };
}

async function generateOne(
  deps: IllustrationDeps,
  syllabus: ReturnType<CourseWorkspace["readSyllabus"]>,
  roster: CharacterRoster,
  wi: TargetWorkItem,
  index: number,
  total: number,
): Promise<void> {
  const { llm, images, workspace } = deps;
  const lesson = workspace.readLesson(syllabus.id, wi.lessonId);
  if (!lesson) throw new Error(`Cannot read lesson: ${wi.lessonId}`);

  const cast: CastMember[] = extractCast(wi.target, lesson, roster);
  const synthPrompt = buildScenePrompt(
    wi.target,
    syllabus,
    wi.chapterIdx,
    wi.lessonIdx,
    lesson,
    cast,
  );
  const { content: sceneDescription } = await llm.call(
    [
      {
        role: "system",
        content:
          "You are a visual art director. Reply with ONE English sentence only.",
      },
      { role: "user", content: synthPrompt },
    ],
    { temperature: 0.4, thinking: false },
  );

  const imagePrompt = buildImagePrompt(sceneDescription.trim(), cast);
  const { b64 } = await images.generate(imagePrompt);
  workspace.writeIllustration(
    syllabus.id,
    `${wi.lessonId}-${wi.target}.png`,
    Buffer.from(b64, "base64"),
  );

  console.log(
    `[${index + 1}/${total}] ${wi.lessonId}-${wi.target} OK${cast.length ? ` cast=${cast.length}` : ""}`,
  );
}

/**
 * 从工作区加载名册,或缺失/regen 时构建(并持久化)。永不抛异常——
 * 失败时返回空名册,插图管线用仅性别回退继续。
 */
async function ensureRoster(
  deps: IllustrationDeps,
  syllabus: ReturnType<CourseWorkspace["readSyllabus"]>,
  opts: GenerateIllustrationsOptions,
): Promise<CharacterRoster> {
  const { llm, workspace } = deps;
  if (!opts.regenRoster) {
    const cached = workspace.readRoster(opts.course);
    if (cached) return cached;
  }
  try {
    const lessons = workspace
      .listLessonsOrdered(opts.course)
      .map((ref) => workspace.readLesson(opts.course, ref.id))
      .filter((l): l is NonNullable<typeof l> => l !== null);
    const speakers = collectSpeakersFromLessons(lessons);
    if (speakers.length === 0) return {};

    const { content } = await llm.call(
      [
        {
          role: "system",
          content:
            "You are a casting director for educational illustrations. Reply with a single JSON object only.",
        },
        {
          role: "user",
          content: buildRosterPrompt(
            syllabus.course.language,
            syllabus.course.learnerLanguage,
            speakers,
          ),
        },
      ],
      { temperature: 0.4, jsonMode: true },
    );
    const roster = parseRosterResponse(stripMarkdownJson(content), speakers);
    workspace.writeRoster(opts.course, roster);
    return roster;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[roster] build failed (${msg}); continuing with empty roster`,
    );
    return {};
  }
}
