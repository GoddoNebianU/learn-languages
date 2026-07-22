import { z } from "zod";

/**
 * Output of the text-explanation AI operation.
 *
 * Explains a sentence (dialogue line) or a paragraph (article block) for a
 * language learner. Each field is Markdown so the UI can render rich content;
 * the prompt enforces the three-section structure (patterns / words / notes).
 *
 * - translation: learner-language translation of the whole input text.
 * - patterns:    句型句式 — sentence structure, grammar patterns at work.
 * - words:       逐词分析 — morphology / inflection of each word (or key words
 *                for longer texts).
 * - notes:       补充讲解 — usage, register, cultural context, common mistakes.
 */
export type ServiceOutputExplain = {
  translation: string;
  patterns: string;
  words: string;
  notes: string;
};

/**
 * Schema for validating cached explain results read from AiCache.
 *
 * Registered in OPERATION_SCHEMAS so `callAI` / `getCached` validate every
 * cached read — stale or schema-mismatched data never reaches the UI.
 */
export const serviceOutputExplainSchema: z.ZodType<ServiceOutputExplain> = z.object({
  translation: z.string(),
  patterns: z.string(),
  words: z.string(),
  notes: z.string(),
});
