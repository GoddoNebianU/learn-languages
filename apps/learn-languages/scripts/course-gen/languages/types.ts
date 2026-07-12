import { z } from "zod";

/**
 * Language Profile — authoritative linguistic ground truth for a target language.
 *
 * This is HUMAN-AUTHORED data (not LLM-generated). It is the single source of
 * truth consumed by: (a) prompt builders (injected as reference so the LLM does
 * not hallucinate paradigms), (b) deterministic validators (catch concrete
 * errors), and (c) the linguistic critique (accuracy checklist).
 *
 * Keep it data-only: no imports from prompt/validate/critique layers.
 */

const forbiddenFormSchema = z.object({
  /** The wrong form as it would appear in target-language text. */
  form: z.string(),
  /** Why it is wrong (shown to the LLM in feedback). */
  reason: z.string(),
  /** The correct form to use instead. */
  useInstead: z.string(),
});

const suffixFormSchema = z.object({
  /** Condition/environment, e.g. "back vowel + voiced final". */
  env: z.string(),
  /** The suffix in target-language script. */
  suffix: z.string(),
  /** Latin transliteration. */
  latin: z.string(),
});

const suffixParadigmSchema = z.object({
  /** Function name in the learner language, e.g. "从格 ablative". */
  name: z.string(),
  /** All correct allomorphs. Anything outside this set for this function is wrong. */
  forms: z.array(suffixFormSchema),
  /** Free-text rule the LLM must obey. */
  rule: z.string(),
});

const terminologySchema = z.object({
  /** Concept label in learner language, e.g. "vowel". */
  concept: z.string(),
  /** Standard target-language term. */
  native: z.string(),
  /** Latin transliteration. */
  latin: z.string(),
});

const standardLexemeSchema = z.object({
  concept: z.string(),
  native: z.string(),
  latin: z.string().optional(),
});

export const languageProfileSchema = z.object({
  /** Target language name, must match Syllabus.course.language. */
  language: z.string(),
  /** Script name as used by validateScript (e.g. "Arabic"). */
  script: z.string(),

  /** Vowel/consonant inventory with classification (for harmony rules). */
  phonology: z.object({
    vowels: z.object({
      front: z.array(z.string()),
      back: z.array(z.string()),
    }),
    /** How to count a syllable nucleus from script (regex of vowel letter chars). */
    vowelLetterPattern: z.string(),
  }),

  /** Suffix paradigms — closed sets. Stated forms must match these. */
  suffixParadigms: z.array(suffixParadigmSchema),

  /** Standard linguistic terminology — use these, not colloquial/wrong ones. */
  terminology: z.array(terminologySchema),

  /** Lexicon of must-be-standard concepts (greetings, pronouns, common nouns). */
  standardLexicon: z.array(standardLexemeSchema),

  /** Forms that must NEVER appear, with their corrections. */
  forbiddenForms: z.array(forbiddenFormSchema),

  draftHedgePhrases: z.array(z.string()).optional(),

  /** Checklist items handed to the linguistic-critique LLM. */
  accuracyChecklist: z.array(z.string()),
});

export type LanguageProfile = z.infer<typeof languageProfileSchema>;
export type ForbiddenForm = z.infer<typeof forbiddenFormSchema>;
export type SuffixParadigm = z.infer<typeof suffixParadigmSchema>;
