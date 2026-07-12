import type { LessonFile } from "../course-types";
import type { LanguageProfile } from "../languages/types";
import { scriptLetterRange } from "../course-validate";
import type { Issue, Validator } from "./types";

/**
 * Completeness check: if a lesson ENUMERATES a declared closed set, it must
 * enumerate ALL of it.
 *
 * Universal and keyword-free. The trigger is structural — the act of
 * enumeration itself — detected by token density: if enough members of a
 * declared set appear as standalone tokens in grammar.body, the text is
 * treating that set as enumerable, so every member must appear. This avoids
 * scanning for language-specific topic words ("vowel", "元音", …); the signal
 * is "you listed 6 of the 8 vowels", which means the same thing in any script.
 *
 * Today covers the vowel inventory (profile.phonology.vowels). The mechanism
 * extends to any future declared closed set.
 */
const ENUMERATION_DENSITY = 0.7;

export const closedSetClaimsValidator: Validator = (lesson, profile): Issue[] => {
  const body = lesson.grammar?.body;
  if (!body) return [];
  const letters = scriptLetterRange(profile.script);
  if (!letters) return [];

  const vowels = [...profile.phonology.vowels.front, ...profile.phonology.vowels.back];
  if (vowels.length === 0) return [];
  const vowelSet = new Set(vowels);

  const tokens = body.match(new RegExp(letters.source, "g")) ?? [];
  const present = new Set(tokens.filter((t) => vowelSet.has(t)));

  const threshold = Math.ceil(vowels.length * ENUMERATION_DENSITY);
  if (present.size < threshold) return [];

  const missing = vowels.filter((v) => !present.has(v));
  if (missing.length === 0) return [];

  return [
    {
      severity: "error",
      code: "incomplete-closed-set",
      field: "grammar.body",
      message: `语法正文枚举了一个封闭集合（出现 ${present.size}/${vowels.length} 个成员），但缺少：${missing.join("、")}。既然要列举，必须覆盖全部 ${vowels.length} 个成员（${vowels.join("、")}）。`,
    },
  ];
};
