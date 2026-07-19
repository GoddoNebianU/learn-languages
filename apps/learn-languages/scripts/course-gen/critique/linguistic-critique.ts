import { callDeepSeek } from "../../shared/llm-client";

const UNIVERSAL_CHECKS = `## 普适核对（适用于任何语言对，必须逐条满足）
A. 一致性：正文不得自相矛盾。
   - 不得保留草稿/自我修正痕迹（如「示例有误」「应为」「（…？）」）。发现错误直接改正，不要在括号里解释。
   - 范式表里每一行的标签、后缀、例子三者必须自洽：例子的实际语音类别必须与该行标签一致。
   - 任何作为范式成员列出的后缀/语素，必须是该语言真实存在的形式，不得发明变体或混入其它语言的近似形式。
B. 完整性：凡枚举一个封闭集合（如元音系统），必须穷尽全部成员，不得遗漏。
C. 权威性：后缀范式、术语、用词必须符合${"目标语言"}的标准用法；翻译必须与原文语义对应（如把"地方"译成"食堂"属语义错配）。拉丁转写/罗马化必须逐音节准确。`;

// Memoized per language so byte-identical system prompts flow into every
// critique call. Any drift here silently breaks DeepSeek's prefix cache,
// which only matches prefixes that are byte-identical across requests.
const _critiqueSystemCache = new Map<string, string>();
const _reviseSystemCache = new Map<string, string>();

function critiqueSystemPrompt(language: string): string {
  const cached = _critiqueSystemCache.get(language);
  if (cached) return cached;
  const result = `你是严格的${language}语言审校专家。请审查给定的课程 JSON 的语言准确性（不是教学法，不是篇幅，只看语言事实）。先逐条核对"普适核对"，再凭你对${language}的知识逐一校验。

${UNIVERSAL_CHECKS}

对每个违反，给出：① 出错字段，② 原文片段，③ 正确写法。不修改内容，只列问题；无违反的条目明确标注"通过"。`;
  _critiqueSystemCache.set(language, result);
  return result;
}

function reviseSystemPrompt(language: string): string {
  const cached = _reviseSystemCache.get(language);
  if (cached) return cached;
  const result = `你是 ${language} 教材编写专家。根据审校意见修正课程内容的语言错误，只返回 JSON。

${UNIVERSAL_CHECKS}

任务要求：保留原 JSON 结构和全部字段，只改有错的地方。只返回修正后的 JSON，不要任何解释。`;
  _reviseSystemCache.set(language, result);
  return result;
}

/**
 * Linguistic-accuracy critique + revise. Two-call flow on deepseek-v4-pro:
 * pro+thinking critiques → pro revises → revised JSON.
 *
 * System prompts are memoized per language so DeepSeek's prefix cache fully
 * reuses them across all lessons in a course. The user message carries only
 * the per-lesson variable payload (lesson JSON, critique output).
 */
export async function linguisticCritiqueAndRevise(
  lessonJson: string,
  language: string,
): Promise<string> {
  const { content: critique } = await callDeepSeek(
    [
      { role: "system", content: critiqueSystemPrompt(language) },
      { role: "user", content: `--- 课程内容 ---\n${lessonJson}` },
    ],
    { model: "deepseek-v4-pro", thinking: true, reasoningEffort: "high", temperature: 0.2 },
  );

  const { content: revised } = await callDeepSeek(
    [
      { role: "system", content: reviseSystemPrompt(language) },
      {
        role: "user",
        content: `--- 审校意见 ---\n${critique}\n\n--- 原始内容 ---\n${lessonJson}`,
      },
    ],
    { jsonMode: true, temperature: 0.2 },
  );

  return revised;
}
