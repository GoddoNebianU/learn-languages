import { getAnswer } from "@/lib/ai/llm";
import { escapeXml } from "@/lib/ai/utils";
import { parseAIGeneratedJSON } from "@/utils/json";
import { serviceOutputExplainSchema } from "@/modules/explain/explain-service-dto";
import type { ServiceOutputExplain } from "@/modules/explain/explain-service-dto";
import { LookUpError, errorMessage } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("explain-orchestrator");

/**
 * Generate a learner-facing explanation of a sentence (dialogue line) or a
 * paragraph (article block): translation, sentence patterns, per-word
 * morphology, and supplementary notes.
 *
 * Mirrors the dictionary orchestrator contract: pure LLM call + Zod-validated
 * parse. Caching / auth / rate-limiting are handled upstream by `callAI`.
 */
export async function executeExplainText(
  text: string,
  queryLang: string,
  definitionLang: string,
): Promise<ServiceOutputExplain> {
  const sentenceCount = (text.match(/[.!?。！？؟\u061F]+/g) || []).length || 1;
  const isLongText = sentenceCount > 3;

  const prompt = `
你是一位${definitionLang}语言教学专家。请为以下${queryLang}文本生成面向${definitionLang}学习者的讲解。

【待讲解文本】（${queryLang}）
${escapeXml(text)}

【任务】生成 JSON，包含四个字段，全部使用${definitionLang}撰写（除原文引用外）：

1. "translation"：整段文本的${definitionLang}翻译（自然流畅，不要逐字机翻）

2. "patterns"：句型句式分析（Markdown）。指出文本中出现的核心句型、语法结构、语序特点。每个要点用一句话点明句型，再结合原文说明（如：主谓宾结构、名词变格、时态用法等）

3. "words"：逐词形态分析（Markdown）。${
  isLongText
    ? "文本较长，只挑选关键动词、有形态变化的词、易混淆词进行分析（不必逐词）。"
    : "逐词分析每个词的词形（词干、变形、时态/人称/格变化等），格式如「原文词 → 原形（变形说明）」。"
}

4. "notes"：补充讲解（Markdown）。包括用法场景、语体（正式/口语）、文化背景、学习者常见错误等。

【JSON 格式】
{"translation":"...","patterns":"...","words":"...","notes":"..."}

【质量要求】
- 讲解准确、简洁、有教学价值，适合${definitionLang}母语者学习${queryLang}
- Markdown 中可用 **加粗**、列表、> 引用等格式
- 每个字段都要有实质内容，不允许为空字符串
- 只返回 JSON，不要其它文字
`.trim();

  try {
    const result = await getAnswer(
      [
        { role: "system", content: `你是${queryLang}语言教学专家，返回完整 JSON 讲解数据。` },
        { role: "user", content: prompt },
      ],
      { jsonMode: true },
    ).then((s) => parseAIGeneratedJSON<ServiceOutputExplain>(s, serviceOutputExplainSchema));

    if (!result.translation?.trim()) throw new Error("讲解缺少翻译");
    if (!result.patterns?.trim()) throw new Error("讲解缺少句型分析");
    if (!result.words?.trim()) throw new Error("讲解缺少逐词分析");
    if (!result.notes?.trim()) throw new Error("讲解缺少补充讲解");

    log.info("Generated text explanation", { chars: text.length });
    return result;
  } catch (error) {
    log.error("Text explanation failed", { error: errorMessage(error) });
    throw new LookUpError(errorMessage(error, "讲解生成失败"));
  }
}
