import { z } from "zod";
import { lessonContentSchema } from "../../src/modules/course/course-content-schemas";

export const lessonFileSchema = lessonContentSchema.extend({ title: z.string() });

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
        })
      ),
    })
  ),
});

export type Syllabus = z.infer<typeof syllabusSchema>;
export type LessonSpec = Syllabus["chapters"][0]["lessons"][0];
export type LessonFile = z.infer<typeof lessonFileSchema>;

export type WorkItem = {
  chapterIdx: number;
  lessonIdx: number;
  filePath: string;
  lesson: LessonSpec;
};
