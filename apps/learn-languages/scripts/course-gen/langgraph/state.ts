import { Annotation } from "@langchain/langgraph";
import type { LessonFile, WorkItem } from "../course-types";
import type { Syllabus } from "../course-types";

export type LessonStatus = "ok" | "failed";

export interface LessonResult {
  lessonId: string;
  status: LessonStatus;
  attempts: number;
  critiqued: boolean;
  critiqueAccepted: boolean;
}

export interface CourseConfig {
  syllabus: Syllabus;
  fewShot: string | null;
  courseDir: string;
  maxAttempts: number;
}

export const LessonState = Annotation.Root({
  chapterIdx: Annotation<number>,
  lessonIdx: Annotation<number>,
  maxAttempts: Annotation<number>,
  attempts: Annotation<number>,
  feedback: Annotation<string | undefined>,
  draft: Annotation<LessonFile | null>,
  finalLesson: Annotation<LessonFile | null>,
  status: Annotation<LessonStatus>,
  critiqued: Annotation<boolean>,
  critiqueAccepted: Annotation<boolean>,
});

export type LessonGraphState = typeof LessonState.State;

export const OverallState = Annotation.Root({
  chapterIdx: Annotation<number>,
  lessonIdx: Annotation<number>,
  workItems: Annotation<WorkItem[]>,
  results: Annotation<LessonResult[]>({
    reducer: (a, b) => a.concat(b),
    default: () => [],
  }),
});
