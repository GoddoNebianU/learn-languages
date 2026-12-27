/**
 * 审校与修正模式(LlmPort 注入的纯编排)。
 *
 * system prompt 按语言记忆化,使 DeepSeek 的前缀缓存在课程的所有课时中
 * 完整复用——它只匹配跨请求字节完全相同的前缀。
 */
import type { LlmPort } from "../infra/ports";

/** 通用两步审校:pro+thinking 审查 → jsonMode 修订。 */
export async function critiqueAndRevise(
  llm: LlmPort,
  content: string,
  critiquePrompt: string,
): Promise<string> {
  const { content: critique } = await llm.call(
    [
      {
        role: "system",
        content:
          "你是一位严格的语言教学审查专家。请逐一指出问题，不要修改内容。",
      },
      { role: "user", content: `${critiquePrompt}\n\n${content}` },
    ],
    {
      model: "deepseek-flash",
      thinking: true,
      reasoningEffort: "high",
      temperature: 0.3,
    },
  );

  const { content: revised } = await llm.call(
    [
      {
        role: "system",
        content:
          "你是一位语言教材编写专家。根据审查意见改进内容，只返回 JSON。",
      },
      {
        role: "user",
        content: `根据以下审查意见改进内容。保留原有 JSON 格式和所有字段，只返回改进后的 JSON，不要其他文字。\n\n审查意见：\n${critique}\n\n原始内容：\n${content}`,
      },
    ],
    { jsonMode: true, temperature: 0.3 },
  );

  return revised;
}

const UNIVERSAL_CHECKS = `## 普适核对（适用于任何语言对，必须逐条满足）
A. 一致性：正文不得自相矛盾。
   - 不得保留草稿/自我修正痕迹（如「示例有误」「应为」「（…？）」）。发现错误直接改正，不要在括号里解释。
   - 范式表里每一行的标签、后缀、例子三者必须自洽：例子的实际语音类别必须与该行标签一致。
   - 任何作为范式成员列出的后缀/语素，必须是该语言真实存在的形式，不得发明变体或混入其它语言的近似形式。
B. 完整性：凡枚举一个封闭集合（如元音系统），必须穷尽全部成员，不得遗漏。
C. 权威性：后缀范式、术语、用词必须符合${"目标语言"}的标准用法；翻译必须与原文语义对应（如把"地方"译成"食堂"属语义错配）。拉丁转写/罗马化必须逐音节准确。`;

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
 * 语言准确性审校 + 修正:pro+thinking 审校 → pro 修正 → 修正后的 JSON。
 * user 消息只携带按课时变化的负载(课时 JSON、审校输出)。
 */
export async function linguisticCritiqueAndRevise(
  llm: LlmPort,
  lessonJson: string,
  language: string,
): Promise<string> {
  const { content: critique } = await llm.call(
    [
      { role: "system", content: critiqueSystemPrompt(language) },
      { role: "user", content: `--- 课程内容 ---\n${lessonJson}` },
    ],
    {
      model: "deepseek-flash",
      thinking: true,
      reasoningEffort: "high",
      temperature: 0.2,
    },
  );

  const { content: revised } = await llm.call(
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
