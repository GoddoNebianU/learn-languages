import { getAnswerStream } from "@/lib/ai/llm";
import type { ChatMessage } from "@/lib/ai/llm";
import { escapeXml } from "@/lib/ai/utils";

export function buildExplainMessages(
  text: string,
  queryLang: string,
  definitionLang: string,
): ChatMessage[] {
  const prompt = `
你是一位${definitionLang}语言教学专家。请为以下${queryLang}文本生成面向${definitionLang}学习者的逐句讲解。

【待讲解文本】（${queryLang}）
${escapeXml(text)}

【任务】将文本按句子（句号/问号/感叹号等）拆分，逐句讲解。全部使用${definitionLang}撰写（除原文引用外）。用 Markdown 输出：

如果只有一句，直接讲解不加标题编号；如果有多句，每句用 ### 三级标题标注（如「### 第 1 句」）。每句依次写：

- **翻译**：该句的${definitionLang}翻译
- **句型句式**：该句出现的核心句型、语法结构、语序特点，结合原文说明
- **逐词分析**：逐词分析词形（词干、变形、时态/人称/格变化等），格式如「原文词 → 原形（变形说明）」

所有句子讲完后，用 ## 二级标题输出「补充讲解」，涵盖整体用法、语体（正式/口语）、文化背景、学习者常见错误等。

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
