import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  articleSchema,
  type Article,
  type ArticleDetail,
  type ArticleSummary,
} from "./article-schema";

// ============================================
// 加载器（仅服务端——从磁盘读取 JSON）
//
// 资源库文章以扁平的自包含 JSON 文件存放：
//   src/data/library/{slug}.json
// 封面插图可选，按约定推导：
//   public/library/{slug}.png
// ============================================

const DATA_DIR = join(process.cwd(), "src", "data", "library");
const PUBLIC_DIR = join(process.cwd(), "public");

const _articleCache = new Map<string, Article>();
let _slugs: string[] | null = null;

/** 扫描一次 DATA_DIR，返回文章 slug 列表（= JSON 文件名）。 */
function getArticleSlugs(): string[] {
  if (_slugs) return _slugs;
  try {
    _slugs = readdirSync(DATA_DIR, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith(".json"))
      .map((e) => e.name.replace(/\.json$/, ""));
  } catch {
    _slugs = [];
  }
  return _slugs;
}

/** 路径穿越守卫：slug 必须是白名单内的纯文件名。 */
function isSafeSlug(slug: string): boolean {
  return (
    getArticleSlugs().includes(slug) &&
    !slug.includes("/") &&
    !slug.includes("\\") &&
    !slug.includes("..")
  );
}

function loadArticle(slug: string): Article | null {
  if (!isSafeSlug(slug)) return null;
  const cached = _articleCache.get(slug);
  if (cached) return cached;
  try {
    const raw = readFileSync(join(DATA_DIR, `${slug}.json`), "utf8");
    const parsed = articleSchema.parse(JSON.parse(raw));
    _articleCache.set(slug, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function illustrationPath(slug: string): string | null {
  const rel = `library/${slug}.png`;
  return existsSync(join(PUBLIC_DIR, rel)) ? `/${rel}` : null;
}

function toSummary(article: Article): ArticleSummary {
  return {
    slug: article.slug,
    title: article.title,
    language: article.language,
    excerpt: article.excerpt,
    ...(article.topic ? { topic: article.topic } : {}),
    ...(article.createdAt ? { createdAt: article.createdAt } : {}),
    hasIllustration: illustrationPath(article.slug) !== null,
  };
}

/** 返回所有资源库文章的摘要（createdAt 最新的在前，其次按标题）。 */
export function getAllArticles(): ArticleSummary[] {
  return getArticleSlugs()
    .map((slug) => loadArticle(slug))
    .filter((a): a is Article => a !== null)
    .map(toSummary)
    .sort((a, b) => {
      const da = a.createdAt ?? "";
      const db = b.createdAt ?? "";
      if (da !== db) return db.localeCompare(da);
      return a.title.localeCompare(b.title);
    });
}

/** 返回某 slug 的完整文章（含推导出的封面插图），未找到则返回 null。 */
export function getArticle(slug: string): ArticleDetail | null {
  const article = loadArticle(slug);
  if (!article) return null;
  const path = illustrationPath(slug);
  return {
    ...article,
    ...(path ? { illustration: { path, alt: article.title } } : {}),
  };
}

/** 资源库中出现的不同文章语言（用于列表筛选标签）。 */
export function getArticleLanguages(): string[] {
  const langs = new Set<string>();
  for (const slug of getArticleSlugs()) {
    const a = loadArticle(slug);
    if (a) langs.add(a.language);
  }
  return [...langs].sort();
}
