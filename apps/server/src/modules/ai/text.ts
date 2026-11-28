export function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function stripIpaBrackets(ipa: string): string {
  return ipa
    .trim()
    .replace(/^[\[\]/\\]+/, "")
    .replace(/[\[\]/\\]+$/, "");
}
