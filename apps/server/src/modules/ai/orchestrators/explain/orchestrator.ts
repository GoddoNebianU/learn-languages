import { escapeXml } from "../../text";
import type { ChatMessage, LlmClient } from "../llm";
import { splitSentences } from "./split-sentences";

function buildExplainMessages(
  text: string,
  queryLang: string,
  definitionLang: string,
): ChatMessage[] {
  const sentences = splitSentences(text);

  const prompt =
    sentences.length <= 1
      ? buildSingleSentencePrompt(
          sentences[0] ?? text,
          queryLang,
          definitionLang,
        )
      : buildMultiSentencePrompt(sentences, queryLang, definitionLang);

  return [
    {
      role: "system",
      content: `你是${queryLang}语言教学专家，直接输出 Markdown 格式的讲解。`,
    },
    { role: "user", content: prompt },
  ];
}

function buildSingleSentencePrompt(
  sentence: string,
  queryLang: string,
  definitionLang: string,
): string {
  return `请讲解以下${queryLang}句子，用${definitionLang}撰写（除原文引用外）。输出 Markdown：

> ${escapeXml(sentence)}

- **翻译**：该句的${definitionLang}翻译
- **句型句式**：该句出现的核心句型、语法结构、语序特点，结合原文说明
- **逐词分析**：逐词分析词形（词干、变形、时态/人称/格变化等），格式如「原文词 → 原形（变形说明）」

最后用 ## 补充讲解 写整体用法、语体（正式/口语）、文化背景、学习者常见错误等。

直接输出 Markdown，不要包裹在代码块或 JSON 中。`;
}

function buildMultiSentencePrompt(
  sentences: string[],
  queryLang: string,
  definitionLang: string,
): string {
  const sentenceList = sentences
    .map((sentence, index) => `> ${index + 1}. ${escapeXml(sentence)}`)
    .join("\n");

  return `请逐句讲解以下${queryLang}文本（共 ${sentences.length} 句），用${definitionLang}撰写（除原文引用外）。输出 Markdown：

${sentenceList}

每句用 ### 三级标题标注（如「### 第 1 句」），然后依次写：

- **翻译**：该句的${definitionLang}翻译
- **句型句式**：该句出现的核心句型、语法结构、语序特点，结合原文说明
- **逐词分析**：逐词分析词形（词干、变形、时态/人称/格变化等），格式如「原文词 → 原形（变形说明）」

所有句子讲完后，用 ## 补充讲解 写整体用法、语体（正式/口语）、文化背景、学习者常见错误等。

直接输出 Markdown，不要包裹在代码块或 JSON 中。`;
}

export interface ExplainOrchestrator {
  streamExplainText(
    text: string,
    queryLang: string,
    definitionLang: string,
  ): AsyncGenerator<string>;
}

export function createExplainOrchestrator(options: {
  llm: LlmClient;
}): ExplainOrchestrator {
  return {
    async *streamExplainText(text, queryLang, definitionLang) {
      const messages = buildExplainMessages(text, queryLang, definitionLang);
      yield* options.llm.getAnswerStream(messages);
    },
  };
}
