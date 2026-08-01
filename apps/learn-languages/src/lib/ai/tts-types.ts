import { z } from "zod";

/**
 * Output of TTS synthesis: base64-encoded audio bytes + MIME content type.
 * Lives outside tts.ts (a "use server" file cannot export types).
 */
export type TtsOutput = {
  audio: string;
  contentType: string;
};

/** Schema for validating cached TTS results read from AiCache. */
export const ttsOutputSchema: z.ZodType<TtsOutput> = z.object({
  audio: z.string(),
  contentType: z.string(),
});
