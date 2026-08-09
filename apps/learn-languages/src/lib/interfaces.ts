import z from "zod";

// Text Speaker 类型
export const TextSpeakerItemSchema = z.object({
  text: z.string(),
  language: z.string(),
  ipa: z.string().optional(),
});

export const TextSpeakerArraySchema = z.array(TextSpeakerItemSchema);

// 字母表类型
export type SupportedAlphabets = "japanese" | "english" | "uyghur" | "esperanto";

export interface Letter {
  letter: string;
  letter_sound_ipa: string;
  letter_name_ipa?: string;
  roman_letter?: string;
}
