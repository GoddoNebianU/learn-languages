import type { LlmPort } from "../../infra/ports";
import { chunkBalanced, stripMarkdownJson, unwrapJsonArray } from "../text";
import type { LemmatizedToken } from "./types";
import { z } from "zod";

const BATCH_SIZE = 12;

const itemSchema = z.object({
  surface: z.string(),
  lemma: z.string(),
  pos: z.string(),
});

async function lemmatizeBatch(
  llm: LlmPort,
  batch: string[],
  language: string,
): Promise<LemmatizedToken[]> {
  const prompt = `你是${language}语形态学专家。对下面每个${language}语词形做词干还原（lemma），只返回词性和词典形，不要翻译和音标。
返回 JSON 数组，每个元素含：
- surface：原词形（必须与输入完全一致）
- lemma：词典形/原形（去除所有词缀后的词根或词典收录形）
- pos：词性（用中文标注：名词/动词/形容词/代词/后置词/数词/副词/连词/感叹词/助词等）

输入词形：${JSON.stringify(batch)}

只返回 JSON 数组，不要任何解释文字。`;

  // 模型默认会推理；在批量任务上它会把整个 completion 预算
  // 烧在 reasoning_content 上并返回空的 `content`（finish=length），客户端
  // 会当成错误并重试——表现为数分钟的卡死。thinking:false 必须保留；不要
  // "升级"它。
  const { content } = await llm.call(
    [
      {
        role: "system",
        content: `你是 ${language} 语言形态学专家，只返回 JSON。`,
      },
      { role: "user", content: prompt },
    ],
    {
      model: "deepseek-flash",
      jsonMode: true,
      thinking: false,
      temperature: 0.2,
    },
  );

  const parsed = z
    .array(itemSchema)
    .safeParse(unwrapJsonArray(JSON.parse(stripMarkdownJson(content))));
  if (!parsed.success)
    throw new Error(
      `lemmatize batch failed validation: ${parsed.error.message}`,
    );

  const batchSet = new Set(batch);
  return parsed.data.filter((it) => batchSet.has(it.surface));
}

export async function lemmatizeTokens(
  llm: LlmPort,
  tokens: string[],
  language: string,
): Promise<LemmatizedToken[]> {
  if (tokens.length === 0) return [];
  const batches = chunkBalanced(tokens, BATCH_SIZE);
  const results = await Promise.all(
    batches.map((b) => lemmatizeBatch(llm, b, language)),
  );
  return results.flat();
}
