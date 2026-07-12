import { z } from "zod";

export const vocabularyItemSchema = z.object({
  word: z.string(),
  pronunciation: z.string().optional(),
  translation: z.string(),
  partOfSpeech: z.string().optional(),
  example: z.string().optional(),
  exampleTranslation: z.string().optional(),
});

export const dialogueLineSchema = z.object({
  speaker: z.string(),
  text: z.string(),
  translation: z.string().optional(),
  gender: z.enum(["male", "female"]).optional(),
});

export const exerciseQuestionSchema = z.object({
  type: z.enum(["MULTIPLE_CHOICE", "FILL_BLANK"]),
  question: z.string(),
  options: z.array(z.string()).optional(),
  answer: z.union([z.number(), z.string()]),
  explanation: z.string().optional(),
});

export const lessonContentSchema = z.object({
  article: z
    .object({
      body: z.string(),
      translation: z.string().optional(),
      gender: z.enum(["male", "female"]).optional(),
    })
    .optional(),
  dialogue: z
    .object({
      lines: z.array(dialogueLineSchema),
    })
    .optional(),
  vocabulary: z
    .object({
      items: z.array(vocabularyItemSchema),
    })
    .optional(),
  grammar: z
    .object({
      body: z.string(),
    })
    .optional(),
  exercises: z
    .object({
      questions: z.array(exerciseQuestionSchema),
    })
    .optional(),
  illustration: z
    .object({
      dialogue: z.object({ path: z.string(), alt: z.string() }).optional(),
      article: z.object({ path: z.string(), alt: z.string() }).optional(),
    })
    .optional(),
});

export type VocabularyItem = z.infer<typeof vocabularyItemSchema>;
export type DialogueLine = z.infer<typeof dialogueLineSchema>;
export type ExerciseQuestion = z.infer<typeof exerciseQuestionSchema>;
export type LessonContent = z.infer<typeof lessonContentSchema>;

export const EMPTY_LESSON_CONTENT: LessonContent = {
  article: { body: "" },
  dialogue: { lines: [] },
  vocabulary: { items: [] },
  grammar: { body: "" },
  exercises: { questions: [] },
};
