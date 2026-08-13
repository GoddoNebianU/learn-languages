/**
 * 去除字符串两侧包裹的 IPA 边界字符（`[`、`]`、`/`、`\`——任意数量、两侧皆去）。
 * 「什么算 IPA 括号」的唯一真源——既用于存储前清洗 LLM 输出，也供
 * `formatIpaDisplay` 渲染使用。
 */
export function stripIpaBrackets(ipa: string): string {
  return ipa
    .trim()
    .replace(/^[\[\]/\\]+/, "")
    .replace(/[\[\]/\\]+$/, "");
}

/**
 * 把 IPA 字符串归一化为展示形态：去掉首尾的 `[`、`]`、`/`、`\`（任意数量），
 * 再包上一对 `[]`。假值输入返回 ""，使调用方的 `{value && ...}` 守卫仍然有效。
 */
export function formatIpaDisplay(ipa: string | null | undefined): string {
  const cleaned = stripIpaBrackets(ipa ?? "");
  return cleaned ? `[${cleaned}]` : "";
}
