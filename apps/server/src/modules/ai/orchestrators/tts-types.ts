import { z } from "zod";

export type TtsVoice = "male" | "female";
export const DEFAULT_TTS_VOICE: TtsVoice = "female";

const audioOutputSchema = z.union([
  z.string(),
  z.object({ uri: z.string() }).passthrough(),
]);

function findHttpUrl(value: unknown): string | null {
  if (typeof value === "string" && /^https?:\/\//.test(value)) return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const uri = record.uri;
    if (typeof uri === "string" && /^https?:\/\//.test(uri)) return uri;
    for (const nested of Object.values(record)) {
      const hit = findHttpUrl(nested);
      if (hit) return hit;
    }
  }
  return null;
}

export function extractAudioUri(output: unknown): string | null {
  if (!output) return null;
  const parsed = audioOutputSchema.safeParse(output);
  if (parsed.success) {
    if (typeof parsed.data === "string") return parsed.data;
    return parsed.data.uri;
  }
  return findHttpUrl(output);
}

export const omnivoiceTaskSchema = z
  .object({
    status: z.number(),
    id: z.string().optional(),
    output: z.unknown().optional(),
    error: z.unknown().optional(),
  })
  .passthrough();
