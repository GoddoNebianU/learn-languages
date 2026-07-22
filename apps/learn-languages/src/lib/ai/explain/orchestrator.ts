import { getAnswerStream } from "@/lib/ai/llm";
import type { ChatMessage } from "@/lib/ai/llm";
import { escapeXml } from "@/lib/ai/utils";

export function buildExplainMessages(
  text: string,
  queryLang: string,
  definitionLang: string,
): ChatMessage[] {
  const sentenceCount = (text.match(/[.!?。！？؟\u061F]+/g) || []).length || 1;
  const isLongText = sentenceCount > 3;

  const prompt = `
你是一位${definitionLang}语言教学专家。请为以下${queryLang}文本生成面向${definitionLang}学习者的讲解。

【待讲解文本】（${queryLang}）
${escapeXml(text)}

【任务】用 Markdown 生成讲解，包含以下四个部分（每部分用 ## 二级标题开头），全部使用${definitionLang}撰写（除原文引用外）：

## 翻译
整段文本的${definitionLang}翻译（自然流畅，不要逐字机翻）

## 句型句式
指出文本中出现的核心句型、语法结构、语序特点。每个要点用一句话点明句型，再结合原文说明（如：主谓宾结构、名词变格、时态用法等）

## 逐词分析
${isLongText
  ? "文本较长，只挑选关键动词、有形态变化的词、易混淆词进行分析（不必逐词）。"
  : "逐词分析每个词的词形（词干、变形、时态/人称/格变化等），格式如「原文词 → 原形（变形说明）」。"}

## 补充讲解
包括用法场景、语体（正式/口语）、文化背景、学习者常见错误等

【质量要求】
- 讲解准确、简洁、有教学价值，适合${definitionLang}母语者学习${queryLang}
- Markdown 中可用 **加粗**、列表、> 引用等格式
- 每个部分都要有实质内容
- 直接输出 Markdown，不要包裹在代码块或 JSON 中
`.trim();

  return [
    { role: "system", content: `你是${queryLang}语言教学专家，直接输出 Markdown 格式的讲解。` },
    { role: "user", content: prompt },
  ];
}

export async function* streamExplainText(
  text: string,
  queryLang: string,
  definitionLang: string,
): AsyncGenerator<string> {
  const messages = buildExplainMessages(text, queryLang, definitionLang);
  yield* getAnswerStream(messages);
}
