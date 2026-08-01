import { z } from "zod";
import { callDeepSeek, stripMarkdownJson } from "../../shared/llm-client";
import { chunk } from "../../shared/chunk";
import type { AnchoredCandidate, EnrichedCandidate } from "./types";

const BATCH_SIZE = 12;

interface EnrichInput {
  lemma: string;
  pos: string;
  example: string;
}

const resultSchema = z.object({
  lemma: z.string(),
  translation: z.string(),
  pronunciation: z.string(),
  exampleTranslation: z.string(),
});

async function enrichBatch(items: EnrichInput[], language: string, learnerLanguage: string) {
  const prompt = `你是${language}语词典专家。下面每个词附带它在课文中的真实例句。请根据例句语境给出最贴切的释义和音标，并翻译例句。
返回 JSON 数组，每个元素含：
- lemma：原词（必须与输入完全一致）
- translation：${learnerLanguage}释义（根据例句语境选最贴切义项，消歧）
- pronunciation：IPA 国际音标
- exampleTranslation：把例句翻译成${learnerLanguage}（若例句为空则留空字符串）

输入：${JSON.stringify(items)}

只返回 JSON 数组，不要任何解释文字。`;

  const { content } = await callDeepSeek(
    [
      { role: "system", content: `你是 ${language} 词典专家，只返回 JSON。` },
      { role: "user", content: prompt },
    ],
    { model: "deepseek-v4-pro", jsonMode: true, thinking: false, temperature: 0.2 }
  );

  const parsed = z.array(resultSchema).safeParse(JSON.parse(stripMarkdownJson(content)));
  if (!parsed.success) throw new Error(`enrich batch failed validation: ${parsed.error.message}`);
  return parsed.data;
}

export async function enrichCards(
  anchored: AnchoredCandidate[],
  language: string,
  learnerLanguage: string
): Promise<EnrichedCandidate[]> {
  if (anchored.length === 0) return [];
  const inputs: EnrichInput[] = anchored.map((c) => ({
    lemma: c.lemma,
    pos: c.pos,
    example: c.exampleText ?? "",
  }));
  const batches = chunk(inputs, BATCH_SIZE);
  const results = (
    await Promise.all(batches.map((b) => enrichBatch(b, language, learnerLanguage)))
  ).flat();
  const byLemma = new Map(results.map((r) => [r.lemma, r]));

  const enriched: EnrichedCandidate[] = [];
  for (const c of anchored) {
    const r = byLemma.get(c.lemma);
    if (!r) throw new Error(`enrich produced no entry for lemma "${c.lemma}"`);
    enriched.push({
      ...c,
      translation: r.translation,
      pronunciation: r.pronunciation,
      // keep the lesson's own dialogue translation where we have it; otherwise use the LLM's
      exampleTranslation: c.exampleTranslation ?? r.exampleTranslation,
    });
  }
  return enriched;
}
