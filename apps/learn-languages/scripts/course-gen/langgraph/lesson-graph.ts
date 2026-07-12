import { StateGraph, START, END, type LangGraphRunnableConfig } from "@langchain/langgraph";
import { callDeepSeek } from "../deepseek-client";
import { buildLessonPrompt } from "../course-prompt";
import { parseLesson, validateScript } from "../course-validate";
import { allValidators, hasErrors, formatIssuesAsFeedback } from "../validate";
import { linguisticCritiqueAndRevise } from "../critique/linguistic-critique";
import type { LessonFile } from "../course-types";
import type { Issue } from "../validate";
import { LessonState, type LessonGraphState, type CourseConfig } from "./state";

type LangGraphConfig = { configurable: CourseConfig };

function cfg(config: LangGraphRunnableConfig): CourseConfig {
  return (config as LangGraphConfig).configurable;
}

function noDraftError(attempt: number): Issue {
  return {
    severity: "error",
    code: "no-draft",
    field: "draft",
    message: `第 ${attempt} 次生成未产出可解析的草稿（JSON 解析或文字校验失败）。`,
  };
}

async function generateNode(state: LessonGraphState, config: LangGraphRunnableConfig): Promise<Partial<LessonGraphState>> {
  const { syllabus, profile, fewShot } = cfg(config);
  const enforcement = syllabus.languageAnalysis.scriptEnforcement;
  const prompt = buildLessonPrompt(syllabus, state.chapterIdx, state.lessonIdx, fewShot, state.feedback, profile);

  let draft: LessonFile | null = null;
  let feedback: string | undefined;
  try {
    const { content } = await callDeepSeek(
      [
        { role: "system", content: `你是一位语言教材编写专家，只返回 JSON。${enforcement}` },
        { role: "user", content: prompt },
      ],
      { jsonMode: true, thinking: false, temperature: 0.4 },
    );
    draft = parseLesson(content);
    if (draft) {
      const scriptErr = validateScript(draft, syllabus.languageAnalysis.script);
      if (scriptErr) {
        draft = null;
        feedback = scriptErr;
      }
    } else {
      feedback = "上次输出 JSON 解析失败，请严格返回合法 JSON。";
    }
  } catch (err) {
    feedback = err instanceof Error ? err.message : String(err);
  }

  return { draft, feedback, attempts: state.attempts + 1 };
}

function validateNode(state: LessonGraphState, config: LangGraphRunnableConfig): Partial<LessonGraphState> {
  if (!state.draft) {
    const issues = [noDraftError(state.attempts)];
    return { issues, feedback: formatIssuesAsFeedback(issues) };
  }
  const { profile } = cfg(config);
  const issues = profile ? allValidators(state.draft, profile) : [];
  return { issues, feedback: hasErrors(issues) ? formatIssuesAsFeedback(issues) : undefined };
}

function routeAfterValidate(state: LessonGraphState): "generate" | "critique" | typeof END {
  const clean = state.draft !== null && !hasErrors(state.issues);
  if (clean) return "critique";
  if (state.attempts < state.maxAttempts) return "generate";
  return END;
}

async function critiqueNode(state: LessonGraphState, config: LangGraphRunnableConfig): Promise<Partial<LessonGraphState>> {
  const { profile, syllabus } = cfg(config);
  const draft = state.draft;
  if (!draft) return { finalLesson: null, status: "failed" };
  if (!profile) return { finalLesson: draft, status: "ok", critiqued: false, critiqueAccepted: false };

  try {
    const revised = await linguisticCritiqueAndRevise(JSON.stringify(draft), profile);
    const revisedLesson = parseLesson(revised);
    if (revisedLesson && !validateScript(revisedLesson, syllabus.languageAnalysis.script)) {
      const revisedIssues = allValidators(revisedLesson, profile);
      if (!hasErrors(revisedIssues)) {
        return { finalLesson: revisedLesson, status: "ok", critiqued: true, critiqueAccepted: true, issues: revisedIssues };
      }
    }
    return { finalLesson: draft, status: "ok", critiqued: true, critiqueAccepted: false };
  } catch {
    return { finalLesson: draft, status: "ok", critiqued: true, critiqueAccepted: false };
  }
}

export function buildLessonGraph() {
  return new StateGraph(LessonState)
    .addNode("generate", generateNode)
    .addNode("validate", validateNode)
    .addNode("critique", critiqueNode)
    .addEdge(START, "generate")
    .addEdge("generate", "validate")
    .addConditionalEdges("validate", routeAfterValidate)
    .addEdge("critique", END)
    .compile();
}
