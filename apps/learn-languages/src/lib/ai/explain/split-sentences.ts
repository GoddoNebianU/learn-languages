const TERMINATORS = new Set([
  ".",
  "!",
  "?",
  "\u3002", // CJK full stop 。
  "\uFF01", // fullwidth ！
  "\uFF1F", // fullwidth ？
  "\u061F", // Arabic ？
]);

// 成对引号（开闭不同码点）：进入/退出引号上下文，引号内的句末标点不触发切分，
// 避免 "«...!» دەيدۇ." 这类含引语叙述被拆成残片。
const QUOTE_OPEN = new Set(["«", "\u2018", "\u201C"]);
const QUOTE_CLOSE = new Set(["»", "\u2019", "\u201D"]);
const WORD_RE = /\p{L}|\p{N}/u;

function isWordChar(ch: string): boolean {
  return WORD_RE.test(ch);
}

export function splitSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const sentences: string[] = [];
  let buf = "";
  let depth = 0;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    buf += ch;

    if (QUOTE_OPEN.has(ch)) {
      depth++;
    } else if (QUOTE_CLOSE.has(ch)) {
      depth = Math.max(0, depth - 1);
    } else if (ch === "'" || ch === '"') {
      // ASCII 直引号开闭同码点（" vs "），无法如弯引号般无歧义配对。用词边界消歧：
      // 形如 : 'Word（前非词元 + 后字母）视为开引号；形如 Word.' 后非词元视为闭引号；
      // 形如 l'amico（前后皆字母）是撇号/省字号，不影响 depth。这样意大利语的 '...' 对白
      // 与 l'/un' 类省字号可同时正确处理。
      const prev = i > 0 ? trimmed[i - 1] : " ";
      const next = i + 1 < trimmed.length ? trimmed[i + 1] : " ";
      if (depth === 0) {
        if (!isWordChar(prev) && isWordChar(next)) depth++;
      } else if (!isWordChar(next)) {
        depth = Math.max(0, depth - 1);
      }
    } else if (depth === 0 && TERMINATORS.has(ch)) {
      // 连续的多个句末标点合并为一次切分边界（保留 "Wait!!!" 为一条）。
      while (i + 1 < trimmed.length && TERMINATORS.has(trimmed[i + 1])) {
        i++;
        buf += trimmed[i];
      }
      const s = buf.trim();
      if (s) sentences.push(s);
      buf = "";
    }
  }

  const tail = buf.trim();
  if (tail) sentences.push(tail);
  return sentences.filter(Boolean);
}
