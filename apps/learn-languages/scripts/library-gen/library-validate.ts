import { existsSync, readFileSync } from "node:fs";
import { articleSchema, type Article } from "../../src/modules/library/article-schema";

/**
 * 将原始 LLM 字符串解析 + 校验为 Article。兼容 ```json 围栏。
 * 任何解析/校验失败均返回 null（永不抛错）。
 */
export function parseArticle(content: string): Article | null {
  try {
    const raw = JSON.parse(
      content.startsWith("```")
        ? content.replace(/```(?:json)?\s*([\s\S]*?)```/, "$1").trim()
        : content
    );
    const result = articleSchema.safeParse(raw);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** 幂等检查：该路径下是否已存在有效文章？ */
export function isArticleValid(filePath: string): boolean {
  if (!existsSync(filePath)) return false;
  try {
    return articleSchema.safeParse(JSON.parse(readFileSync(filePath, "utf8"))).success;
  } catch {
    return false;
  }
}
