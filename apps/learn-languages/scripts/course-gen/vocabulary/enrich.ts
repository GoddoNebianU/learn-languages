import { z } from "zod";
import { callDeepSeek, stripMarkdownJson } from "../deepseek-client";
import { chunk } from "../shared/chunk";
import type { EnrichedCandidate, VocabularyCandidate } from "./types";

const BATCH_SIZE = 12;

const itemSchema = z.object({
  lemma: z.string(),
  translation: z.string(),
  pronunciation: z.string(),
});

async function enrichBatch(
  lemmas: string[],
  language: string,
  learnerLanguage: string,
) {
  const prompt = `你是${language}语词典专家。为下面每个${language}语词（词典形）给出${learnerLanguage}释义和 IPA 国际音标。
返回 JSON 数组，每个元素含：
- lemma：原词（必须与输入完全一致）
- translation：${learnerLanguage}释义（一词多义给最常见义项）
- pronunciation：IPA 国际音标

输入：${JSON.stringify(lemmas)}

只返回 JSON 数组，不要任何解释文字。`;

  const { content } = await callDeepSeek(
    [
      { role: "system", content: `你是 ${language} 词典专家，只返回 JSON。` },
      { role: "user", content: prompt },
    ],
    { model: "deepseek-v4-pro", jsonMode: true, thinking: false, temperature: 0.2 },
  );

  const parsed = z.array(itemSchema).safeParse(JSON.parse(stripMarkdownJson(content)));
  if (!parsed.success) throw new Error(`enrich batch failed validation: ${parsed.error.message}`);
  return parsed.data;
}

export async function enrichCandidates(
  candidates: VocabularyCandidate[],
  language: string,
  learnerLanguage: string,
): Promise<EnrichedCandidate[]> {
  if (candidates.length === 0) return [];
  const lemmas = candidates.map((c) => c.lemma);
  const batches = chunk(lemmas, BATCH_SIZE);
  const results = (await Promise.all(batches.map((b) => enrichBatch(b, language, learnerLanguage)))).flat();
  const byLemma = new Map(results.map((r) => [r.lemma, r]));

  const enriched: EnrichedCandidate[] = [];
  for (const c of candidates) {
    const entry = byLemma.get(c.lemma);
    if (!entry) throw new Error(`enrich produced no entry for lemma "${c.lemma}"`);
    enriched.push({ ...c, translation: entry.translation, pronunciation: entry.pronunciation });
  }
  return enriched;
}
