import { callDeepSeek } from "../deepseek-client";
import { buildReferenceBlock, buildLinguisticChecklist } from "../course-prompt";
import type { LanguageProfile } from "../languages/types";

const UNIVERSAL_CHECKS = `## 普适核对（适用于任何语言对，必须逐条满足）
A. 一致性：正文不得自相矛盾。
   - 不得保留草稿/自我修正痕迹（如「示例有误」「应为」「（…？）」）。发现错误直接改正，不要在括号里解释自己改了什么。
   - 范式表里每一行的标签、后缀、例子三者必须自洽：例子的实际语音类别必须与该行标签一致。
   - 任何作为范式成员列出的后缀/语素，必须是下方"权威语言事实"里已声明的形式；不得发明未声明的变体。
B. 完整性：凡枚举一个封闭集合（如元音系统），必须穷尽全部成员，不得遗漏。
C. 权威性：后缀范式、标准术语、标准用词必须与下方"权威语言事实"完全一致；翻译必须与原文语义对应（如把"地方"译成"食堂"属语义错配）。`;

/**
 * Linguistic-accuracy critique + revise.
 *
 * Runs on deepseek-v4-pro with thinking enabled — the strongest available
 * model — because linguistic verification of a low-resource language needs the
 * most reasoning depth. The critique prompt is UNIVERSAL (the three constant
 * categories: Consistency, Completeness, Authority) plus the per-language
 * reference block and accuracy checklist from the profile. No language-specific
 * prompt text is hardcoded here.
 *
 * Flow: pro+thinking critiques → flash revises → returns revised JSON string.
 * Callers re-validate the result deterministically before accepting it.
 */
export async function linguisticCritiqueAndRevise(
  lessonJson: string,
  profile: LanguageProfile,
): Promise<string> {
  const reference = buildReferenceBlock(profile);
  const checklist = buildLinguisticChecklist(profile);
  const dataBlock = [reference, checklist].filter(Boolean).join("\n\n");

  const critiquePrompt = `你是严格的语言审校专家。请审查下面这份课程 JSON 的**语言准确性**（不是教学法，不是篇幅，只看语言事实）。先逐条核对"普适核对"，再用"权威语言事实"逐项校验。

${UNIVERSAL_CHECKS}

${dataBlock}

对每个违反，给出：① 出错字段，② 原文片段，③ 正确写法。不修改内容，只列问题；无违反的条目也明确标注"通过"。`;

  const { content: critique } = await callDeepSeek(
    [
      { role: "system", content: `你是 ${profile.language} 语言审校专家，只指出语言事实性错误。` },
      { role: "user", content: `${critiquePrompt}\n\n--- 课程内容 ---\n${lessonJson}` },
    ],
    { model: "deepseek-v4-pro", thinking: true, reasoningEffort: "high", temperature: 0.2 },
  );

  const { content: revised } = await callDeepSeek(
    [
      { role: "system", content: `你是 ${profile.language} 教材编写专家。根据审校意见修正语言错误，只返回 JSON。` },
      {
        role: "user",
        content: `根据审校意见修正课程内容的语言错误。保留原 JSON 结构和全部字段，只改有错的地方。只返回修正后的 JSON，不要任何解释。

${UNIVERSAL_CHECKS}

${dataBlock}

--- 审校意见 ---
${critique}

--- 原始内容 ---
${lessonJson}`,
      },
    ],
    { jsonMode: true, thinking: false, temperature: 0.2 },
  );

  return revised;
}
