import { Annotation } from "@langchain/langgraph";
import type { LessonFile, WorkItem } from "../course-types";
import type { Syllabus } from "../course-types";
import type { Issue } from "../validate";
import type { LanguageProfile } from "../languages/types";

export type LessonStatus = "ok" | "failed";

export interface LessonResult {
  lessonId: string;
  status: LessonStatus;
  attempts: number;
  critiqued: boolean;
  critiqueAccepted: boolean;
  residualIssues: number;
}

export interface CourseConfig {
  syllabus: Syllabus;
  profile: LanguageProfile | null;
  fewShot: string | null;
  courseDir: string;
  maxAttempts: number;
}

/**
 * Per-lesson subgraph state. Each node overwrites fields (last-value semantics);
 * no cross-lesson sharing — lessons are independent and run in parallel.
 */
export const LessonState = Annotation.Root({
  chapterIdx: Annotation<number>,
  lessonIdx: Annotation<number>,
  maxAttempts: Annotation<number>,
  attempts: Annotation<number>,
  feedback: Annotation<string | undefined>,
  draft: Annotation<LessonFile | null>,
  issues: Annotation<Issue[]>,
  finalLesson: Annotation<LessonFile | null>,
  status: Annotation<LessonStatus>,
  critiqued: Annotation<boolean>,
  critiqueAccepted: Annotation<boolean>,
});

export type LessonGraphState = typeof LessonState.State;

/**
 * Outer graph state. `results` is a reducer accumulator: every parallel
 * lesson worker contributes one entry, merged by concatenation.
 */
export const OverallState = Annotation.Root({
  chapterIdx: Annotation<number>,
  lessonIdx: Annotation<number>,
  workItems: Annotation<WorkItem[]>,
  results: Annotation<LessonResult[]>({
    reducer: (a, b) => a.concat(b),
    default: () => [],
  }),
});
