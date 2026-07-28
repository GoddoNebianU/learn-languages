import { z } from "zod";
import { callDeepSeek, stripMarkdownJson } from "../../shared/llm-client";
import { chunk } from "../../shared/chunk";
import type { LemmatizedToken } from "./types";

const BATCH_SIZE = 12;

const itemSchema = z.object({
  surface: z.string(),
  lemma: z.string(),
  pos: z.string(),
});

async function lemmatizeBatch(batch: string[], language: string): Promise<LemmatizedToken[]> {
  const prompt = `你是${language}语形态学专家。对下面每个${language}语词形做词干还原（lemma），只返回词性和词典形，不要翻译和音标。
返回 JSON 数组，每个元素含：
- surface：原词形（必须与输入完全一致）
- lemma：词典形/原形（去除所有词缀后的词根或词典收录形）
- pos：词性（用中文标注：名词/动词/形容词/代词/后置词/数词/副词/连词/感叹词/助词等）

输入词形：${JSON.stringify(batch)}

只返回 JSON 数组，不要任何解释文字。`;

  // deepseek-v4-pro reasons by default; on a batch task it burns the whole
  // completion budget on reasoning_content and returns empty `content`
  // (finish=length), which the client treats as an error and retries — seen as
  // a multi-minute hang. thinking:false MUST stay; do not "upgrade" it.
  const { content } = await callDeepSeek(
    [
      { role: "system", content: `你是 ${language} 语言形态学专家，只返回 JSON。` },
      { role: "user", content: prompt },
    ],
    { model: "deepseek-v4-pro", jsonMode: true, thinking: false, temperature: 0.2 }
  );

  const parsed = z.array(itemSchema).safeParse(JSON.parse(stripMarkdownJson(content)));
  if (!parsed.success)
    throw new Error(`lemmatize batch failed validation: ${parsed.error.message}`);

  const batchSet = new Set(batch);
  return parsed.data.filter((it) => batchSet.has(it.surface));
}

export async function lemmatizeTokens(
  tokens: string[],
  language: string
): Promise<LemmatizedToken[]> {
  if (tokens.length === 0) return [];
  const batches = chunk(tokens, BATCH_SIZE);
  const results = await Promise.all(batches.map((b) => lemmatizeBatch(b, language)));
  return results.flat();
}
