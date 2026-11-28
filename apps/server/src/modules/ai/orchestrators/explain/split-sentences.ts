const TERMINATORS = new Set([
  ".",
  "!",
  "?",
  "\u3002",
  "\uFF01",
  "\uFF1F",
  "\u061F",
]);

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
  let buffer = "";
  let depth = 0;

  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    if (char === undefined) continue;
    buffer += char;

    if (QUOTE_OPEN.has(char)) {
      depth++;
    } else if (QUOTE_CLOSE.has(char)) {
      depth = Math.max(0, depth - 1);
    } else if (char === "'" || char === '"') {
      const prev = (i > 0 ? trimmed[i - 1] : " ") ?? " ";
      const next = (i + 1 < trimmed.length ? trimmed[i + 1] : " ") ?? " ";
      if (depth === 0) {
        if (!isWordChar(prev) && isWordChar(next)) depth++;
      } else if (!isWordChar(next)) {
        depth = Math.max(0, depth - 1);
      }
    } else if (depth === 0 && TERMINATORS.has(char)) {
      for (;;) {
        const nextChar = trimmed[i + 1];
        if (nextChar === undefined || !TERMINATORS.has(nextChar)) break;
        i++;
        buffer += nextChar;
      }
      const sentence = buffer.trim();
      if (sentence) sentences.push(sentence);
      buffer = "";
    }
  }

  const tail = buffer.trim();
  if (tail) sentences.push(tail);
  return sentences.filter(Boolean);
}
