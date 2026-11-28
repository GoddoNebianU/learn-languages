import { z } from "zod";

/** 字母表 JSON 的 wire schema（public/alphabets/*.json）。 */
const letterSchema = z.object({
  letter: z.string(),
  letter_sound_ipa: z.string(),
  letter_name_ipa: z.string().optional(),
  roman_letter: z.string().optional(),
});

export const lettersSchema = z.array(letterSchema);

export type Letter = z.infer<typeof letterSchema>;

export type SupportedAlphabet = "japanese" | "english" | "uyghur" | "esperanto";
