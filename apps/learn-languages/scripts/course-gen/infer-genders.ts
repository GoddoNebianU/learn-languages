/**
 * Infer and backfill gender for all dialogue lines and articles.
 *
 * Phase 1: Collect unique speaker names across all courses.
 * Phase 2: Batch-infer speaker genders via DeepSeek (1 call, all names).
 * Phase 3: Batch-infer article narrator gender via DeepSeek (batches of 10).
 * Phase 4: Apply inferred genders to all lesson JSONs.
 *
 * Usage:
 *   DEEPSEEK_API_KEY=REDACTED
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { callDeepSeek, printCost } from "../shared/llm-client";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses");
const ARTICLE_BATCH_SIZE = 10;

type Gender = "male" | "female";

type LessonFile = {
  article?: { paragraphs: string[][]; translation?: string; gender?: Gender };
  dialogue?: { lines: Array<{ speaker: string; sentences: string[]; gender?: Gender }> };
  [key: string]: unknown;
};

type LessonEntry = { path: string; data: LessonFile };

// ============================================
// Scan lessons
// ============================================

function scanAllLessons(): LessonEntry[] {
  const entries: LessonEntry[] = [];
  for (const courseSlug of readdirSync(DATA_DIR)) {
    const courseDir = join(DATA_DIR, courseSlug);
    const metaPath = join(courseDir, "meta.json");
    if (!existsSync(metaPath)) continue;
    const meta = JSON.parse(readFileSync(metaPath, "utf8"));
    for (const chapter of meta.chapters ?? []) {
      for (const lesson of chapter.lessons ?? []) {
        if (!lesson.file) continue;
        const lessonPath = join(courseDir, lesson.file);
        if (!existsSync(lessonPath)) continue;
        entries.push({ path: lessonPath, data: JSON.parse(readFileSync(lessonPath, "utf8")) });
      }
    }
  }
  return entries;
}

// ============================================
// Phase 1-2: Speaker gender inference
// ============================================

function collectSpeakers(entries: LessonEntry[]): string[] {
  const speakers = new Set<string>();
  for (const { data } of entries) {
    for (const line of data.dialogue?.lines ?? []) {
      if (!line.gender) speakers.add(line.speaker);
    }
  }
  return [...speakers];
}

async function inferSpeakerGenders(speakers: string[]): Promise<Map<string, Gender>> {
  if (speakers.length === 0) return new Map();
  const list = speakers.map((s, i) => `${i}: ${s}`).join("\n");
  const prompt = `You are a linguistics expert. Assign a gender ("male" or "female") to each speaker label from language-learning dialogues.

Rules:
- Personal names: use cultural naming conventions (Uyghur, Italian, Chinese).
- Role labels (Barista, Venditore, etc.): pick whichever feels natural.
- Pronouns or generic words (مەن = I, كىشى = person): assign "female".
Return ONLY a JSON object mapping the index number to gender: {"0": "male", "1": "female", ...}

Speakers:
${list}`;

  const { content } = await callDeepSeek([{ role: "user", content: prompt }], {
    jsonMode: true,
    temperature: 0.1,
  });
  const raw = JSON.parse(content) as Record<string, string>;
  const map = new Map<string, Gender>();
  speakers.forEach((s, i) => {
    const g = raw[String(i)];
    map.set(s, g === "male" ? "male" : "female");
  });
  return map;
}

// ============================================
// Phase 3: Article gender inference
// ============================================

async function inferArticleGenders(entries: LessonEntry[]): Promise<Map<string, Gender>> {
  const result = new Map<string, Gender>();
  const pending = entries.filter((e) => {
    const art = e.data.article;
    return art?.paragraphs?.length && !art.gender;
  });

  for (let i = 0; i < pending.length; i += ARTICLE_BATCH_SIZE) {
    const batch = pending.slice(i, i + ARTICLE_BATCH_SIZE);
    const batchText = batch
      .map((e, j) => {
        const art = e.data.article!;
        const orig = art.paragraphs.flat().join(" ").slice(0, 150);
        const tr = (art.translation ?? "").slice(0, 200);
        return `[${j}] ${orig}\n    translation: ${tr}`;
      })
      .join("\n\n");

    const prompt = `For each article, determine the narrator's gender for TTS voice selection.
- First-person: infer from names, gendered grammar, or context.
- Third-person or unclear: return "female" (default voice).
Return ONLY JSON: [{"i": 0, "g": "male"}, ...]

Articles:
${batchText}`;

    const { content } = await callDeepSeek([{ role: "user", content: prompt }], {
      jsonMode: true,
      temperature: 0.1,
    });

    try {
      const parsed = JSON.parse(content) as Array<{ i: number; g: string }>;
      for (const item of parsed) {
        const entry = batch[item.i];
        if (entry) result.set(entry.path, item.g === "male" ? "male" : "female");
      }
    } catch {
      for (const entry of batch) result.set(entry.path, "female");
    }
    console.log(
      `  articles: ${Math.min(i + ARTICLE_BATCH_SIZE, pending.length)}/${pending.length}`
    );
  }
  return result;
}

// ============================================
// Phase 4: Apply + write
// ============================================

function applyGenders(
  entries: LessonEntry[],
  speakerMap: Map<string, Gender>,
  articleMap: Map<string, Gender>
): { dialogueUpdated: number; articlesUpdated: number } {
  let dialogueUpdated = 0;
  let articlesUpdated = 0;

  for (const entry of entries) {
    const { data, path } = entry;
    let changed = false;

    for (const line of data.dialogue?.lines ?? []) {
      if (!line.gender) {
        line.gender = speakerMap.get(line.speaker) ?? "female";
        dialogueUpdated++;
        changed = true;
      }
    }

    if (data.article?.paragraphs?.length && !data.article.gender) {
      data.article.gender = articleMap.get(path) ?? "female";
      articlesUpdated++;
      changed = true;
    }

    if (changed) {
      writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");
    }
  }
  return { dialogueUpdated, articlesUpdated };
}

// ============================================
// Main
// ============================================

async function main() {
  const entries = scanAllLessons();
  console.log(`Found ${entries.length} lessons`);

  const speakers = collectSpeakers(entries);
  console.log(`Unique speakers without gender: ${speakers.length}`);

  console.log("\nInferring speaker genders...");
  const speakerMap = await inferSpeakerGenders(speakers);
  console.log(`  ${speakerMap.size} speakers classified`);

  console.log("\nInferring article narrator genders...");
  const articleMap = await inferArticleGenders(entries);
  console.log(`  ${articleMap.size} articles classified`);

  const { dialogueUpdated, articlesUpdated } = applyGenders(entries, speakerMap, articleMap);
  console.log(`\nDone: ${dialogueUpdated} dialogue lines + ${articlesUpdated} articles updated`);
  printCost("Total");
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
