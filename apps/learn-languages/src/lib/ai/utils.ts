/**
 * Shared utilities for AI orchestrators.
 *
 * Eliminates 4 copies of escapeXml across:
 *   - reading/orchestrator.ts
 *   - translator/orchestrator.ts
 *   - dictionary/stage4-entriesGeneration.ts
 *   - dictionary/stage1-preprocess.ts
 */

/** Escape special XML characters for safe embedding in LLM prompts. */
export function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
