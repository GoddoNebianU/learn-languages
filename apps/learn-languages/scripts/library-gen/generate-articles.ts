/**
 * Library article generation pipeline.
 *
 * Three phases, each reusing the shared generation infrastructure
 * (scripts/shared/):
 *   A. Topic planning  — DeepSeek proposes N topic specs (slug/title/topic/brief)
 *   B. Article writing — DeepSeek writes one full single-language article per
 *                        spec; validates against the canonical articleSchema;
 *                        optional critique pass; idempotent (skip existing).
 *   C. Cover art       — (optional --illustrations) DeepSeek synthesizes a scene
 *                        sentence, FLUX renders a PNG cover.
 *
 * Articles are far simpler than courses (no chapters, vocabulary, exercises, or
 * dialogue), so this uses a plain batch loop instead of LangGraph.
 *
 * Usage:
 *   DEEPSEEK_API_KEY=REDACTED
 *     --lang "Uyghur" --count 10 [--paragraphs 4] [--concurrency 5] \
 *     [--max-attempts 3] [--hint "festivals, food, daily life"] \
 *     [--critique] [--illustrations] [--force]
 *
 * Illustrations additionally need OPENROUTER_API_KEY.
 */
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgv } from "../shared/cli";
import { chunk } from "../shared/chunk";
import {
  callDeepSeek,
  stripMarkdownJson,
  printCost,
  critiqueAndRevise,
} from "../shared/llm-client";
import { generateImage, printImageCost } from "../shared/image-client";
import { initLogger, log } from "../shared/run-logger";
import { topicSpecSchema, type TopicSpec } from "./library-types";
import { parseArticle, isArticleValid } from "./library-validate";
import {
  buildTopicsPrompt,
  buildArticlePrompt,
  buildCoverScenePrompt,
  buildCoverImagePrompt,
} from "./library-prompt";
import type { Article } from "../../src/modules/library/article-schema";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "library");
const PUBLIC_DIR = join(__dirname, "..", "..", "public");

function parseArgs() {
  const args = parseArgv(process.argv.slice(2));
  const lang = args.get("lang");
  const count = parseInt(args.get("count", "0"), 10);
  const paragraphs = parseInt(args.get("paragraphs", "4"), 10);
  const concurrency = parseInt(args.get("concurrency", "5"), 10);
  const maxAttempts = parseInt(args.get("max-attempts", "3"), 10);
  const hint = args.get("hint", "");
  const force = args.has("force");
  const critique = args.has("critique");
  const illustrations = args.has("illustrations");

  if (!lang) {
    console.error(
      "Usage: npx tsx scripts/library-gen/generate-articles.ts --lang <language> --count <N>\n" +
        '  [--paragraphs 4] [--concurrency 5] [--max-attempts 3] [--hint "..."] [--critique] [--illustrations] [--force]'
    );
    process.exit(1);
  }
  if (count < 1) {
    console.error("--count <N> is required and must be >= 1");
    process.exit(1);
  }
  return {
    lang,
    count,
    paragraphs,
    concurrency,
    maxAttempts,
    hint,
    force,
    critique,
    illustrations,
  };
}

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "library"
  );
}

// ============================================
// Phase A — topic planning
// ============================================

async function generateTopics(lang: string, count: number, hint: string): Promise<TopicSpec[]> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { content } = await callDeepSeek(
      [
        { role: "system", content: `你是一位${lang}阅读材料编辑，只返回 JSON。` },
        { role: "user", content: buildTopicsPrompt(lang, count, hint) },
      ],
      { jsonMode: true, temperature: 0.6 }
    );
    try {
      const raw = JSON.parse(stripMarkdownJson(content));
      const result = topicSpecSchema.array().safeParse(raw);
      if (result.success) {
        // dedupe by slug, cap at count
        const seen = new Set<string>();
        return result.data
          .filter((t) => (seen.has(t.slug) ? false : seen.add(t.slug)))
          .slice(0, count);
      }
      console.error(
        `  topic attempt ${attempt + 1} validation failed: ${JSON.stringify(result.error.issues.slice(0, 2))}`
      );
    } catch (e) {
      console.error(
        `  topic attempt ${attempt + 1} parse failed: ${e instanceof Error ? e.message : e}`
      );
    }
  }
  return [];
}

// ============================================
// Phase B — article writing
// ============================================

async function generateOneArticle(
  lang: string,
  spec: TopicSpec,
  paragraphs: number,
  maxAttempts: number,
  useCritique: boolean
): Promise<{ article: Article; critiqued: boolean } | null> {
  const todayIso = new Date().toISOString().slice(0, 10);
  let article: Article | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { content } = await callDeepSeek(
      [
        { role: "system", content: `你是一位${lang}作家，只返回 JSON。` },
        { role: "user", content: buildArticlePrompt(lang, spec, paragraphs, todayIso) },
      ],
      { jsonMode: true, temperature: 0.5 }
    );
    article = parseArticle(content);
    if (article) break;
    console.log(`    ${spec.slug} attempt ${attempt}/${maxAttempts} invalid, retrying`);
  }
  if (!article) return null;

  // The planned slug is the source of truth for the filename (idempotency).
  article.slug = spec.slug;

  let critiqued = false;
  if (useCritique) {
    const critiquePrompt =
      `请审查以下${lang}短文 JSON 的质量，逐一指出问题：\n` +
      `1. 是否完全只用${lang}（无翻译、IPA、音标、释义、注释、双语）？\n` +
      `2. 段落数量是否为 ${paragraphs}，每段是否充实（2-4句）？\n` +
      `3. 语言是否自然地道、语法正确？\n` +
      `4. 内容是否具体有信息量、有连贯性？`;
    try {
      const revised = await critiqueAndRevise(JSON.stringify(article, null, 2), critiquePrompt);
      const revisedArticle = parseArticle(revised);
      if (revisedArticle) {
        revisedArticle.slug = spec.slug;
        article = revisedArticle;
        critiqued = true;
      }
    } catch (e) {
      console.log(
        `    ${spec.slug} critique failed, keeping original: ${e instanceof Error ? e.message : e}`
      );
    }
  }

  return { article, critiqued };
}

function writeArticle(article: Article): void {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(
    join(DATA_DIR, `${article.slug}.json`),
    JSON.stringify(article, null, 2) + "\n",
    "utf8"
  );
}

// ============================================
// Phase C — cover illustration (optional)
// ============================================

function readWrittenArticle(slug: string): Article | null {
  const filePath = join(DATA_DIR, `${slug}.json`);
  if (!existsSync(filePath)) return null;
  try {
    return parseArticle(readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

async function generateCover(article: Article): Promise<boolean> {
  const coverDir = join(PUBLIC_DIR, "library");
  mkdirSync(coverDir, { recursive: true });
  const outPath = join(coverDir, `${article.slug}.png`);
  if (existsSync(outPath)) {
    console.log(`  cover exists, skip: ${article.slug}`);
    return false;
  }
  const { content: scene } = await callDeepSeek(
    [
      {
        role: "system",
        content: "You are a visual art director. Return only the single scene sentence.",
      },
      { role: "user", content: buildCoverScenePrompt(article) },
    ],
    { temperature: 0.4, thinking: false }
  );
  const { b64 } = await generateImage(buildCoverImagePrompt(scene.trim()));
  writeFileSync(outPath, Buffer.from(b64, "base64"));
  return true;
}

// ============================================
// Orchestration
// ============================================

async function main() {
  const opts = parseArgs();
  initLogger("library-gen", slugify(opts.lang));
  log("run-start", opts);
  console.log(`Library generation: ${opts.lang} — ${opts.count} article(s)`);

  console.log("\n=== Phase A: topic planning ===");
  const specs = await generateTopics(opts.lang, opts.count, opts.hint);
  if (specs.length === 0) {
    console.error("No topics generated. Aborting.");
    process.exit(1);
  }
  for (const s of specs) console.log(`  - ${s.slug}: ${s.title} [${s.topic}]`);

  console.log(`\n=== Phase B: article generation (concurrency=${opts.concurrency}) ===`);
  const summary: { slug: string; ok: boolean; critiqued: boolean }[] = [];
  const t0 = Date.now();
  for (const batch of chunk(specs, opts.concurrency)) {
    const settled = await Promise.all(
      batch.map(async (spec) => {
        const filePath = join(DATA_DIR, `${spec.slug}.json`);
        if (!opts.force && isArticleValid(filePath)) {
          console.log(`  skip (exists): ${spec.slug}`);
          return { slug: spec.slug, ok: true as const, critiqued: false };
        }
        const r = await generateOneArticle(
          opts.lang,
          spec,
          opts.paragraphs,
          opts.maxAttempts,
          opts.critique
        );
        if (!r) {
          console.log(`  FAIL: ${spec.slug}`);
          return { slug: spec.slug, ok: false as const, critiqued: false };
        }
        writeArticle(r.article);
        console.log(
          `  ok: ${spec.slug} (${r.article.paragraphs.length} paragraphs${r.critiqued ? ", critiqued" : ""})`
        );
        return { slug: spec.slug, ok: true as const, critiqued: r.critiqued };
      })
    );
    summary.push(...settled);
  }
  const okCount = summary.filter((r) => r.ok).length;
  console.log(
    `\nArticles: ${okCount}/${specs.length} ok in ${Math.round((Date.now() - t0) / 1000)}s`
  );

  if (opts.illustrations) {
    console.log("\n=== Phase C: cover illustrations ===");
    let made = 0;
    for (const spec of specs) {
      const article = readWrittenArticle(spec.slug);
      if (!article) continue;
      try {
        if (await generateCover(article)) made++;
      } catch (e) {
        console.log(`  cover FAIL ${spec.slug}: ${e instanceof Error ? e.message : e}`);
      }
    }
    console.log(`Covers generated: ${made}`);
    printImageCost("Illustrations");
  }

  log("run-summary", { ok: okCount, total: specs.length, illustrations: opts.illustrations });
  printCost("Total");
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
