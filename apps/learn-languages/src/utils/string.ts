// Strip wrapping [] and // from LLM-returned IPA strings
export function stripIpaBrackets(ipa: string): string {
  return ipa.trim().replace(/^[\[\/]+/, "").replace(/[\]\/]+$/, "");
}

/**
 * Normalize an IPA string for display: strip leading/trailing `[`, `]`,
 * `/`, `\` (any count) then wrap in a single pair of `[]`. Returns "" for
 * falsy input so callers' `{value && ...}` guards still work.
 */
export function formatIpaDisplay(ipa: string | null | undefined): string {
  if (!ipa) return "";
  const cleaned = ipa
    .trim()
    .replace(/^[\[\]/\\]+/, "")
    .replace(/[\[\]/\\]+$/, "");
  return `[${cleaned}]`;
}
