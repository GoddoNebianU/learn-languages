const SENTENCE_RE = /[^.!?。！？؟\u061F]*[.!?。！？؟\u061F]+|[^.!?。！？؟\u061F]+$/g;

export function splitSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const matches = trimmed.match(SENTENCE_RE);
  if (!matches) return [trimmed];

  return matches.map((s) => s.trim()).filter(Boolean);
}
