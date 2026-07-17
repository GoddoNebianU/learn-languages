import { existsSync, readFileSync } from "node:fs";
import { articleSchema, type Article } from "../../src/modules/library/article-schema";

/**
 * Parse + validate a raw LLM string into an Article. Tolerates ```json fences.
 * Returns null on any parse/validation failure (never throws).
 */
export function parseArticle(content: string): Article | null {
  try {
    const raw = JSON.parse(
      content.startsWith("```")
        ? content.replace(/```(?:json)?\s*([\s\S]*?)```/, "$1").trim()
        : content,
    );
    const result = articleSchema.safeParse(raw);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** Idempotency check: does a valid article already exist at this path? */
export function isArticleValid(filePath: string): boolean {
  if (!existsSync(filePath)) return false;
  try {
    return articleSchema.safeParse(JSON.parse(readFileSync(filePath, "utf8"))).success;
  } catch {
    return false;
  }
}
