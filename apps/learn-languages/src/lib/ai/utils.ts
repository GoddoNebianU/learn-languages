/**
 * AI orchestrator 的共享工具。
 *
 * 消除 escapeXml 在以下文件中的 4 份副本：
 *   - reading/orchestrator.ts
 *   - translator/orchestrator.ts
 *   - dictionary/stage4-entriesGeneration.ts
 *   - dictionary/stage1-preprocess.ts
 */

/** 转义特殊 XML 字符，以便安全地嵌入 LLM prompt。 */
export function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
