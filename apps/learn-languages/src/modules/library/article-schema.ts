import { z } from "zod";

/**
 * Canonical schema for a library article JSON file.
 *
 * Single source of truth — imported by both the runtime loader
 * (src/modules/library/library-data.ts) and the generation script
 * (scripts/library-gen/library-types.ts), so generated output always
 * matches what the loader validates (same pattern as course-content-schemas).
 *
 * Each article is in ONE language only: no translation, IPA, gloss, or
 * explanation. `paragraphs` drives per-paragraph TTS; `gender` drives the
 * narrator voice for full-text + per-paragraph reading.
 */
export const articleSchema = z.object({
  /** URL-safe slug; also the JSON filename (e.g. "spring-festival"). */
  slug: z.string(),
  /** Article title, written in the article's own language. */
  title: z.string(),
  /** Display name of the article language, for listing/filtering (e.g. "Uyghur"). */
  language: z.string(),
  /** 1-2 sentence summary for the listing card, in the article's language. */
  excerpt: z.string(),
  /** Narrator voice for TTS. */
  gender: z.enum(["male", "female"]),
  /** Body, one string per paragraph (drives per-paragraph TTS). */
  paragraphs: z.array(z.string()).min(1),
  /** Topic/category label for grouping in the listing (e.g. "Culture"). Optional. */
  topic: z.string().optional(),
  /** ISO date string for display ordering. Optional. */
  createdAt: z.string().optional(),
});

export type Article = z.infer<typeof articleSchema>;

/** Full article with a convention-derived cover illustration (if the PNG exists). */
export type ArticleDetail = Article & {
  illustration?: { path: string; alt: string };
};

/** Trimmed listing summary (no body) — what the listing page receives. */
export type ArticleSummary = {
  slug: string;
  title: string;
  language: string;
  excerpt: string;
  topic?: string;
  createdAt?: string;
  /** True when a cover illustration PNG exists at public/library/{slug}.png. */
  hasIllustration: boolean;
};
