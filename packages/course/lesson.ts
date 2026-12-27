import { z } from "zod";

export const genderSchema = z.enum(["male", "female"]);

const vocabularyItemSchema = z.object({
  word: z.string().min(1),
  pronunciation: z.string().optional(),
  translation: z.string().min(1),
  partOfSpeech: z.string().optional(),
  example: z.string().optional(),
  exampleTranslation: z.string().optional(),
});

const dialogueLineSchema = z.object({
  speaker: z.string(),
  /** 一句一元素的句子数组。点词讲解只发送被点击的那一句,而非整行。 */
  sentences: z.array(z.string().min(1)).min(1),
  translation: z.string().optional(),
  gender: genderSchema,
});

const exerciseQuestionSchema = z.object({
  type: z.enum(["MULTIPLE_CHOICE", "FILL_BLANK"]),
  question: z.string().min(1),
  options: z.array(z.string()).optional(),
  answer: z.union([z.number(), z.string()]),
  explanation: z.string().optional(),
});

const illustrationRefSchema = z.object({
  path: z.string().min(1),
  alt: z.string(),
});

export const lessonContentSchema = z.object({
  article: z
    .object({
      /** 段落→句子的二维数组。外层每个元素是一个自然段,内层每个元素是一条完整句子(保留句末标点)。 */
      paragraphs: z.array(z.array(z.string().min(1)).min(1)).min(1),
      translation: z.string().optional(),
      gender: genderSchema,
    })
    .optional(),
  dialogue: z.object({ lines: z.array(dialogueLineSchema) }).optional(),
  vocabulary: z.object({ items: z.array(vocabularyItemSchema) }).optional(),
  grammar: z.object({ body: z.string().min(1) }).optional(),
  exercises: z
    .object({ questions: z.array(exerciseQuestionSchema).min(1) })
    .optional(),
  illustration: z
    .object({
      dialogue: illustrationRefSchema.optional(),
      article: illustrationRefSchema.optional(),
    })
    .optional(),
});

export const lessonFileSchema = lessonContentSchema.extend({
  title: z.string().min(1),
});

export type Gender = z.infer<typeof genderSchema>;
export type VocabularyItem = z.infer<typeof vocabularyItemSchema>;
export type DialogueLine = z.infer<typeof dialogueLineSchema>;
export type ExerciseQuestion = z.infer<typeof exerciseQuestionSchema>;
export type LessonContent = z.infer<typeof lessonContentSchema>;
export type LessonFile = z.infer<typeof lessonFileSchema>;

/** 解析 LLM 输出为课时文件;围栏包裹的 JSON 与校验失败都返回 null。 */
export function parseLessonContent(raw: string): LessonFile | null {
  try {
    return (
      lessonFileSchema.safeParse(JSON.parse(stripMarkdown(raw))).data ?? null
    );
  } catch {
    return null;
  }
}

function stripMarkdown(content: string): string {
  return content.startsWith("```")
    ? content.replace(/```(?:json)?\s*([\s\S]*?)```/, "$1").trim()
    : content;
}
