import { z } from "zod";

export const syllabusSchema = z.object({
  id: z.string(),
  course: z.object({
    title: z.string(),
    description: z.string(),
    language: z.string(),
    learnerLanguage: z.string(),
  }),
  languageAnalysis: z.object({
    script: z.string(),
    scriptEnforcement: z.string(),
    teachingPrinciples: z.string(),
  }),
  /** 用户手工追加的课程级要求,随每课 prompt 注入。 */
  notes: z.string().optional(),
  chapters: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      goal: z.string(),
      lessons: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          role: z.enum(["intro", "expand", "synthesis", "review"]),
          grammarPoints: z.array(z.string()),
          vocabularyDomain: z.string(),
          dialogueScene: z.string(),
        }),
      ),
    }),
  ),
});

export type Syllabus = z.infer<typeof syllabusSchema>;
export type LessonSpec = Syllabus["chapters"][0]["lessons"][0];
export type ChapterSpec = Syllabus["chapters"][0];

/** 课时生成工作项:课程中的位置 + 目标文件。 */
export interface WorkItem {
  chapterIdx: number;
  lessonIdx: number;
  lessonId: string;
  lesson: LessonSpec;
}
