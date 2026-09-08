/**
 * 去除字符串两侧包裹的 IPA 边界字符（`[`、`]`、`/`、`\`——任意数量、两侧皆去）。
 * 「什么算 IPA 括号」的唯一真源——既用于存储前清洗 LLM 输出，也供渲染使用。
 */
export function stripIpaBrackets(ipa: string): string {
  return ipa
    .trim()
    .replace(/^[\[\]/\\]+/, "")
    .replace(/[\[\]/\\]+$/, "");
}
