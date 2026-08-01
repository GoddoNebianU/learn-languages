/**
 * Strip wrapping IPA boundary characters (`[`, `]`, `/`, `\` — any count,
 * either side) from a string. The single source of truth for "what counts
 * as an IPA bracket" — used both to clean LLM output before storage and by
 * `formatIpaDisplay` for rendering.
 */
export function stripIpaBrackets(ipa: string): string {
  return ipa
    .trim()
    .replace(/^[\[\]/\\]+/, "")
    .replace(/[\[\]/\\]+$/, "");
}

/**
 * Normalize an IPA string for display: strip leading/trailing `[`, `]`,
 * `/`, `\` (any count) then wrap in a single pair of `[]`. Returns "" for
 * falsy input so callers' `{value && ...}` guards still work.
 */
export function formatIpaDisplay(ipa: string | null | undefined): string {
  const cleaned = stripIpaBrackets(ipa ?? "");
  return cleaned ? `[${cleaned}]` : "";
}
