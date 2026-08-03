import { z } from "zod";
import { articleSchema, type Article } from "../../src/modules/library/article-schema";

/**
 * 阶段 A 产生、阶段 B（文章生成）消费的主题创意。
 * 与运行时 articleSchema 分开，使生成器可在写任何完整文章前
 * 先规划主题。
 */
export const topicSpecSchema = z.object({
  /** URL 安全的拉丁 slug；同时是磁盘文件名（如 "spring-festival"）。必须全局唯一。 */
  slug: z.string(),
  /** 目标语言的文章标题。 */
  title: z.string(),
  /** 目标语言的分类标签（如 "Culture"、"Daily life"）。 */
  topic: z.string(),
  /** 1-2 句话描述文章应涵盖内容的简报。 */
  brief: z.string(),
});

export type TopicSpec = z.infer<typeof topicSpecSchema>;

/**
 * 写入磁盘的文章文件。复用规范运行时 schema，使生成产物
 * 在加载时始终通过校验（与 course-gen 复用 lessonContentSchema
 * 的约定相同）。
 */
export const articleFileSchema = articleSchema;
export type ArticleFile = Article;
