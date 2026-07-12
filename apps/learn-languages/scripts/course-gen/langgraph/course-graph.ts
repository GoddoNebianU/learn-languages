import { StateGraph, START, END, Send, type LangGraphRunnableConfig } from "@langchain/langgraph";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { lessonFileName } from "../course-prompt";
import { buildLessonGraph } from "./lesson-graph";
import { OverallState, type CourseConfig, type LessonResult } from "./state";
import type { Syllabus, WorkItem } from "../course-types";

const lessonGraph = buildLessonGraph();

function lessonOf(syllabus: Syllabus, chapterIdx: number, lessonIdx: number) {
  return syllabus.chapters[chapterIdx].lessons[lessonIdx];
}

async function processLesson(
  state: typeof OverallState.State,
  config: LangGraphRunnableConfig,
): Promise<Partial<typeof OverallState.State>> {
  const { syllabus, courseDir, maxAttempts } = config.configurable as unknown as CourseConfig;
  const lesson = lessonOf(syllabus, state.chapterIdx, state.lessonIdx);
  const filePath = join(courseDir, lessonFileName(lesson.id));

  const initial = {
    chapterIdx: state.chapterIdx,
    lessonIdx: state.lessonIdx,
    maxAttempts,
    attempts: 0,
    feedback: undefined as string | undefined,
    draft: null,
    issues: [],
    finalLesson: null,
    status: "failed" as const,
    critiqued: false,
    critiqueAccepted: false,
  };
  const out = await lessonGraph.invoke(initial, config);

  const final = out.finalLesson ?? out.draft;
  if (final) writeFileSync(filePath, JSON.stringify(final, null, 2) + "\n", "utf8");

  const result: LessonResult = {
    lessonId: lesson.id,
    status: out.status ?? "failed",
    attempts: out.attempts ?? 0,
    critiqued: out.critiqued ?? false,
    critiqueAccepted: out.critiqueAccepted ?? false,
    residualIssues: (out.issues ?? []).filter((i) => i.severity === "error").length,
  };
  return { results: [result] };
}

function fanOutLessons(state: typeof OverallState.State): Send[] {
  return state.workItems.map((wi: WorkItem) => new Send("processLesson", { chapterIdx: wi.chapterIdx, lessonIdx: wi.lessonIdx }));
}

export function buildCourseGraph() {
  return new StateGraph(OverallState)
    .addNode("processLesson", processLesson)
    .addConditionalEdges(START, fanOutLessons)
    .addEdge("processLesson", END)
    .compile();
}
