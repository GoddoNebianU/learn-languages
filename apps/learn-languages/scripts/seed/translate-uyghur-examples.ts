/**
 * One-time script: batch-translate Uyghur example sentences in course
 * JSON files to Chinese using the DeepSeek API.
 *
 * Reads all 48 lesson files in src/data/courses/uyghur/, finds vocabulary
 * items that have `example` but no `exampleTranslation`, translates them
 * in bulk (one API call per lesson), and writes the updated JSON back.
 *
 * Idempotent: items that already have `exampleTranslation` are skipped.
 *
 * Usage:
 *   DEEPSEEK_API_KEY=REDACTED
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "src", "data", "courses", "uyghur");

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";
const MODEL = "deepseek-v4-flash";
const MAX_RETRIES = 3;
const TIMEOUT_MS = 30_000;
const RETRY_BASE_DELAY_MS = 1_000;
const CONCURRENCY = 8;

if (!DEEPSEEK_API_KEY) {
  console.error("DEEPSEEK_API_KEY env var is required");
  process.exit(1);
}

type VocabItem = {
  word: string;
  pronunciation?: string;
  translation: string;
  partOfSpeech?: string;
  example?: string;
  exampleTranslation?: string;
};

type LessonFile = {
  title: string;
  article?: { body: string; translation?: string };
  dialogue?: { lines: Array<{ speaker: string; text: string; translation?: string }> };
  vocabulary?: { items: VocabItem[] };
  grammar?: { body: string };
  exercises?: { questions: unknown[] };
};

async function translateBatch(examples: string[]): Promise<string[]> {
  const prompt = `你是一个维吾尔语到中文的专业翻译。请将以下维吾尔语例句翻译成中文。

要求：
1. 保持原意准确
2. 符合中文表达习惯，简洁自然
3. 只返回 JSON 格式：{"translations": ["翻译1", "翻译2", ...]}
4. translations 数组的长度和顺序必须与输入完全一致

维吾尔语例句列表（JSON 数组）：
${JSON.stringify(examples)}`;

  const body = {
    model: MODEL,
    messages: [
      { role: "system", content: "你是一个专业翻译，只返回 JSON 格式的翻译结果。" },
      { role: "user", content: prompt },
    ],
    temperature: 0.3,
    thinking: { type: "disabled" },
    response_format: { type: "json_object" },
  };

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(DEEPSEEK_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (response.status === 429 || response.status === 503) {
        if (attempt < MAX_RETRIES) {
          const delay = Math.pow(2, attempt) * RETRY_BASE_DELAY_MS;
          console.log(`  Rate limited (${response.status}), retrying in ${delay}ms...`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`API ${response.status}: ${text}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("Empty API response");

      const parsed = JSON.parse(content) as { translations?: string[] };
      if (!Array.isArray(parsed.translations)) {
        throw new Error(`Invalid response format: expected { translations: string[] }`);
      }

      if (parsed.translations.length !== examples.length) {
        throw new Error(
          `Translation count mismatch: expected ${examples.length}, got ${parsed.translations.length}`,
        );
      }

      return parsed.translations;
    } catch (error) {
      if (attempt < MAX_RETRIES) {
        const delay = Math.pow(2, attempt) * RETRY_BASE_DELAY_MS;
        console.log(`  Error: ${error instanceof Error ? error.message : error}, retrying in ${delay}ms...`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error("Max retries exceeded");
}

async function main() {
  const meta = JSON.parse(readFileSync(join(DATA_DIR, "meta.json"), "utf8")) as {
    chapters: Array<{ lessons: Array<{ id: string; file: string }> }>;
  };

  const lessons: { id: string; file: string }[] = [];
  for (const ch of meta.chapters) {
    for (const l of ch.lessons) {
      lessons.push({ id: l.id, file: l.file });
    }
  }

  console.log(`Found ${lessons.length} lessons, concurrency=${CONCURRENCY}`);

  type WorkItem = {
    lessonId: string;
    title: string;
    filePath: string;
    data: LessonFile;
    examples: string[];
    indices: number[];
  };

  const workItems: WorkItem[] = [];
  let totalSkipped = 0;

  for (const lesson of lessons) {
    const filePath = join(DATA_DIR, lesson.file);
    const data: LessonFile = JSON.parse(readFileSync(filePath, "utf8"));
    const items = data.vocabulary?.items ?? [];
    const needTranslation = items.filter((v) => v.example && !v.exampleTranslation);

    if (needTranslation.length === 0) {
      totalSkipped += items.length;
      continue;
    }

    workItems.push({
      lessonId: lesson.id,
      title: data.title,
      filePath,
      data,
      examples: needTranslation.map((v) => v.example!),
      indices: items.map((v, i) => (v.example && !v.exampleTranslation ? i : -1)).filter((i) => i >= 0),
    });
  }

  console.log(`${workItems.length} files need translation, ${totalSkipped} items already done`);

  if (workItems.length === 0) {
    console.log("Nothing to do.");
    return;
  }

  let totalTranslated = 0;
  let filesChanged = 0;
  let done = 0;

  async function processItem(wi: WorkItem) {
    try {
      const translations = await translateBatch(wi.examples);
      const items = wi.data.vocabulary!.items;
      for (let j = 0; j < wi.indices.length; j++) {
        items[wi.indices[j]].exampleTranslation = translations[j] ?? "";
      }
      writeFileSync(wi.filePath, JSON.stringify(wi.data, null, 2) + "\n", "utf8");
      filesChanged++;
      totalTranslated += wi.examples.length;
      done++;
      console.log(`[${done}/${workItems.length}] ${wi.lessonId} OK — ${wi.examples.length} examples`);
    } catch (error) {
      done++;
      console.error(`[${done}/${workItems.length}] ${wi.lessonId} FAILED: ${error instanceof Error ? error.message : error}`);
    }
  }

  for (let i = 0; i < workItems.length; i += CONCURRENCY) {
    const batch = workItems.slice(i, i + CONCURRENCY);
    await Promise.all(batch.map(processItem));
  }

  console.log(`\nDone! Files changed: ${filesChanged}, examples translated: ${totalTranslated}, items skipped: ${totalSkipped}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
