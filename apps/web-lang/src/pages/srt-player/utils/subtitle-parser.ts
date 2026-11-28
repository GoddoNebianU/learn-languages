import type { SubtitleEntry } from "@/pages/srt-player/types";

function toSeconds(timeStr: string): number {
  const parts = timeStr.replace(",", ".").split(":");
  const h = parts[0];
  const m = parts[1];
  const s = parts[2];
  if (!h || !m || !s) return Number.NaN;
  return Number.parseFloat(
    (Number.parseInt(h) * 3600 + Number.parseInt(m) * 60 + Number.parseFloat(s)).toFixed(3)
  );
}

export function parseSrt(data: string): SubtitleEntry[] {
  const lines = data.split(/\r?\n/);
  const result: SubtitleEntry[] = [];
  const timeRe = /(\d{2}:\d{2}:\d{2},\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2},\d{3})/;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line === undefined) break;
    if (!line.trim()) {
      i++;
      continue;
    }

    i++; // skip sequence number
    if (i >= lines.length) break;

    const timeLine = lines[i];
    if (timeLine === undefined) break;
    const timeMatch = timeLine.match(timeRe);
    if (!timeMatch) {
      i++;
      continue;
    }

    const rawStart = timeMatch[1];
    const rawEnd = timeMatch[2];
    if (!rawStart || !rawEnd) {
      i++;
      continue;
    }

    const start = toSeconds(rawStart);
    const end = toSeconds(rawEnd);
    i++;

    let text = "";
    while (i < lines.length) {
      const textLine = lines[i];
      if (textLine === undefined || !textLine.trim()) break;
      text += textLine + "\n";
      i++;
    }

    result.push({
      start,
      end,
      text: text.trim(),
      index: result.length,
    });
    i++;
  }

  return result;
}

export async function loadSubtitle(url: string): Promise<SubtitleEntry[]> {
  const response = await fetch(url);
  const data = await response.text();
  return parseSrt(data);
}
