/**
 * 用例:生成课程大纲(syllabus.json)。
 * 思考模式开启——课程设计需要深度推理;自审校一轮后落盘工作区。
 */
import { stripMarkdownJson } from "../core/text";
import { critiqueAndRevise } from "../core/critique";
import { loadProfile } from "../core/profile";
import {
  buildSyllabusPrompt,
  buildSyllabusCritiquePrompt,
} from "../core/prompts/syllabus-prompt";
import { syllabusSchema, type Syllabus } from "@lernu/course/syllabus";
import type { LlmPort } from "../infra/ports";
import type { CourseWorkspace } from "../infra/workspace";

export interface GenerateSyllabusOptions {
  course?: string;
  lang: string;
  learner: string;
  chapters: number;
  level: string;
  noProfile: boolean;
}

export interface SyllabusDeps {
  llm: LlmPort;
  workspace: CourseWorkspace;
}

const MAX_ATTEMPTS = 3;

export async function generateSyllabus(
  deps: SyllabusDeps,
  opts: GenerateSyllabusOptions,
): Promise<{ syllabus: Syllabus; path: string }> {
  const { llm, workspace } = deps;
  const profile = opts.noProfile ? null : loadProfile(opts.lang);
  if (profile) {
    console.log(
      `Loaded research-derived profile: ${profile.script.name} (${profile.script.letterCount} letters, source: ${profile.source ?? profile.slug})`,
    );
  } else if (!opts.noProfile) {
    console.log(
      "No profile found — falling back to LLM free-form language analysis",
    );
  } else {
    console.log("Profile disabled via --no-profile");
  }

  let syllabus: Syllabus | null = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { content } = await llm.call(
      [
        {
          role: "system",
          content: "你是一位语言课程设计专家，只返回 JSON 格式的教学大纲。",
        },
        { role: "user", content: buildSyllabusPrompt(opts, profile) },
      ],
      { jsonMode: true, thinking: true, temperature: 0.5 },
    );

    try {
      const raw = JSON.parse(stripMarkdownJson(content));
      const result = syllabusSchema.safeParse(raw);
      if (result.success) {
        syllabus = result.data;
        break;
      }
      console.error(
        `Attempt ${attempt + 1}: validation failed: ${JSON.stringify(result.error.issues.slice(0, 2))}`,
      );
    } catch (e) {
      console.error(
        `Attempt ${attempt + 1}: JSON parse failed: ${e instanceof Error ? e.message : e}`,
      );
    }
  }

  if (!syllabus) throw new Error("syllabus generation: all attempts failed");

  syllabus = await selfCritique(llm, syllabus, opts);

  syllabus.id = opts.course ?? syllabus.id;
  let index = 0;
  for (const chapter of syllabus.chapters)
    for (const lesson of chapter.lessons) {
      lesson.id = `l${String(++index).padStart(2, "0")}`;
    }
  const path = workspace.writeSyllabus(syllabus.id, syllabus);
  const totalLessons = syllabus.chapters.reduce(
    (sum, ch) => sum + ch.lessons.length,
    0,
  );
  console.log(`\nSyllabus saved: ${path}`);
  console.log(`Course: ${syllabus.course.title} (${syllabus.id})`);
  console.log(
    `Chapters: ${syllabus.chapters.length}, Lessons: ${totalLessons}`,
  );
  console.log(`\nNext steps:`);
  console.log(`  1. Review and edit ${path}`);
  console.log(`  2. Run: coursegen lessons --course ${syllabus.id}`);
  return { syllabus, path };
}

async function selfCritique(
  llm: LlmPort,
  syllabus: Syllabus,
  opts: GenerateSyllabusOptions,
): Promise<Syllabus> {
  console.log("Self-critique pass (thinking mode ON)...");
  const critiquePrompt = buildSyllabusCritiquePrompt(opts);
  try {
    const revised = await critiqueAndRevise(
      llm,
      JSON.stringify(syllabus),
      critiquePrompt,
    );
    return syllabusSchema.parse(JSON.parse(stripMarkdownJson(revised)));
  } catch {
    console.warn("Self-critique failed, keeping the validated syllabus");
    return syllabus;
  }
}
