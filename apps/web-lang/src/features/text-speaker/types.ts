import { z } from "zod";

/** One saved text-speaker item (`localStorage["text-speaker"]`). */
export const textSpeakerItemSchema = z.object({
  text: z.string(),
  language: z.string(),
  ipa: z.string().optional(),
});

export const textSpeakerArraySchema = z.array(textSpeakerItemSchema);

export type TextSpeakerItem = z.infer<typeof textSpeakerItemSchema>;
