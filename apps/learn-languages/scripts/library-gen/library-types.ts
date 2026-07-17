import { z } from "zod";
import { articleSchema, type Article } from "../../src/modules/library/article-schema";

/**
 * A topic idea produced in phase A and consumed by phase B (article generation).
 * Kept separate from the runtime articleSchema so the generator can plan
 * topics before writing any full article.
 */
export const topicSpecSchema = z.object({
  /** URL-safe Latin slug; also the on-disk filename (e.g. "spring-festival"). Must be globally unique. */
  slug: z.string(),
  /** Article title in the target language. */
  title: z.string(),
  /** Category label in the target language (e.g. "Culture", "Daily life"). */
  topic: z.string(),
  /** 1-2 sentence brief guiding what the article should cover. */
  brief: z.string(),
});

export type TopicSpec = z.infer<typeof topicSpecSchema>;

/**
 * The article file written to disk. Reuses the canonical runtime schema so
 * generated output always validates at load time (same contract as course-gen
 * reusing lessonContentSchema).
 */
export const articleFileSchema = articleSchema;
export type ArticleFile = Article;
