/**
 * 去除字符串两侧包裹的 IPA 边界字符（`[`、`]`、`/`、`\`）。
 */
export function stripIpaBrackets(ipa: string): string {
  return ipa
    .trim()
    .replace(/^[\[\]/\\]+/, "")
    .replace(/[\[\]/\\]+$/, "");
}

/** 归一化为展示形态：去边界后包一对 `[]`；假值返回 ""。 */
export function formatIpaDisplay(ipa: string | null | undefined): string {
  const cleaned = stripIpaBrackets(ipa ?? "");
  return cleaned ? `[${cleaned}]` : "";
}
