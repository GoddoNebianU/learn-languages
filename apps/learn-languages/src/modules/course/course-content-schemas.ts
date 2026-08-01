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
  /**
   * 一句一元素的句子数组。点词讲解时只发送被点击的那一句，而非整行。
   * 每个元素是一条完整句子（保留句末标点），由生成脚本按句切分。
   */
  sentences: z.array(z.string().min(1)).min(1),
  translation: z.string().optional(),
  gender: z.enum(["male", "female"]),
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
      /**
       * 段落→句子的二维数组。外层每个元素是一个自然段，内层每个元素是一条
       * 完整句子（保留句末标点）。点词讲解只发送被点击句子所在的那一条，
       * 而非整段——这是采用句子数组而非单字符串的根本原因。
       */
      paragraphs: z.array(z.array(z.string().min(1)).min(1)).min(1),
      translation: z.string().optional(),
      gender: z.enum(["male", "female"]),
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
