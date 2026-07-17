import { StateGraph, START, END, type LangGraphRunnableConfig } from "@langchain/langgraph";
import { callDeepSeek } from "../../shared/llm-client";
import { buildLessonPrompt } from "../course-prompt";
import { parseLesson } from "../course-validate";
import { linguisticCritiqueAndRevise } from "../critique/linguistic-critique";
import type { LessonFile } from "../course-types";
import { LessonState, type LessonGraphState, type CourseConfig } from "./state";

function cfg(config: LangGraphRunnableConfig): CourseConfig {
  return config.configurable as unknown as CourseConfig;
}

async function generateNode(state: LessonGraphState, config: LangGraphRunnableConfig): Promise<Partial<LessonGraphState>> {
  const { syllabus, fewShot } = cfg(config);
  const enforcement = syllabus.languageAnalysis.scriptEnforcement;
  const prompt = buildLessonPrompt(syllabus, state.chapterIdx, state.lessonIdx, fewShot, state.feedback);

  let draft: LessonFile | null = null;
  let feedback: string | undefined;
  try {
    const { content } = await callDeepSeek(
      [
        { role: "system", content: `你是一位语言教材编写专家，只返回 JSON。${enforcement}` },
        { role: "user", content: prompt },
      ],
      { model: "deepseek-v4-pro", jsonMode: true, thinking: false, temperature: 0.4 },
    );
    draft = parseLesson(content);
    if (!draft) {
      feedback = "上次输出 JSON 解析失败，请严格返回合法 JSON。";
    }
  } catch (err) {
    feedback = err instanceof Error ? err.message : String(err);
  }

  return { draft, feedback, attempts: state.attempts + 1 };
}

function routeAfterGenerate(state: LessonGraphState): "critique" | "generate" | typeof END {
  if (state.draft !== null) return "critique";
  if (state.attempts < state.maxAttempts) return "generate";
  return END;
}

async function critiqueNode(state: LessonGraphState, config: LangGraphRunnableConfig): Promise<Partial<LessonGraphState>> {
  const { syllabus } = cfg(config);
  const draft = state.draft;
  if (!draft) return { finalLesson: null, status: "failed" };
  const language = syllabus.course.language;

  try {
    const revised = await linguisticCritiqueAndRevise(JSON.stringify(draft), language);
    const revisedLesson = parseLesson(revised);
    if (revisedLesson) {
      return { finalLesson: revisedLesson, status: "ok", critiqued: true, critiqueAccepted: true };
    }
    return { finalLesson: draft, status: "ok", critiqued: true, critiqueAccepted: false };
  } catch {
    return { finalLesson: draft, status: "ok", critiqued: true, critiqueAccepted: false };
  }
}

export function buildLessonGraph() {
  return new StateGraph(LessonState)
    .addNode("generate", generateNode)
    .addNode("critique", critiqueNode)
    .addEdge(START, "generate")
    .addConditionalEdges("generate", routeAfterGenerate)
    .addEdge("critique", END)
    .compile();
}
