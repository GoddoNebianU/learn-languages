import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  articleSchema,
  type Article,
  type ArticleDetail,
  type ArticleSummary,
} from "./article-schema";

// ============================================
// Loader (server-side only — reads JSON from disk)
//
// Library articles live as flat self-contained JSON files:
//   src/data/library/{slug}.json
// Cover illustrations are optional, derived by convention:
//   public/library/{slug}.png
// ============================================

const DATA_DIR = join(process.cwd(), "src", "data", "library");
const PUBLIC_DIR = join(process.cwd(), "public");

const _articleCache = new Map<string, Article>();
let _slugs: string[] | null = null;

/** Scans DATA_DIR once and returns the list of article slugs (= JSON filenames). */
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

/** Path-traversal guard: slug must be a plain allowlisted filename. */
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

/** Returns summaries of all library articles (newest createdAt first, then title). */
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

/** Returns the full article for a slug (with derived cover illustration), or null. */
export function getArticle(slug: string): ArticleDetail | null {
  const article = loadArticle(slug);
  if (!article) return null;
  const path = illustrationPath(slug);
  return {
    ...article,
    ...(path ? { illustration: { path, alt: article.title } } : {}),
  };
}

/** Distinct article languages present in the library (for listing filter tabs). */
export function getArticleLanguages(): string[] {
  const langs = new Set<string>();
  for (const slug of getArticleSlugs()) {
    const a = loadArticle(slug);
    if (a) langs.add(a.language);
  }
  return [...langs].sort();
}
