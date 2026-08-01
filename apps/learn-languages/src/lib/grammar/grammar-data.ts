/**
 * Uyghur grammar data loader.
 *
 * Static imports + module-load `parse()` — mirrors the
 * `src/modules/course/course-data.ts` pattern (project convention).
 *
 * All 23 content JSON files plus the manifest are imported as raw JSON
 * (TS `resolveJsonModule: true`), validated against the Zod schemas at
 * module load, and exposed via pure getters.
 *
 * Why static import (not runtime `fetch`):
 * - AGENTS.md mandates Zod validation for all external data; trusted
 *   bundled JSON counts.
 * - Eliminates 8+ runtime round-trips, loading state, and error paths.
 * - ~115 KB raw / ~15 KB gzip — trivially small for the bundle.
 * - Validation runs once per Lambda lifetime and is cached.
 */

import rawManifest from "@/data/grammar/uyghur/manifest.json";

// Outlines (8) — chapter-level prose overviews.
import overview from "@/data/grammar/uyghur/outlines/overview.json";
import phonology from "@/data/grammar/uyghur/outlines/phonology.json";
import writing from "@/data/grammar/uyghur/outlines/writing.json";
import nominal from "@/data/grammar/uyghur/outlines/nominal.json";
import verbal from "@/data/grammar/uyghur/outlines/verbal.json";
import pronounsNumerals from "@/data/grammar/uyghur/outlines/pronouns-numerals.json";
import modifiers from "@/data/grammar/uyghur/outlines/modifiers.json";
import syntax from "@/data/grammar/uyghur/outlines/syntax.json";

// Tables (15) — paradigm / morphology quick-reference tables.
import vowels from "@/data/grammar/uyghur/tables/vowels.json";
import consonants from "@/data/grammar/uyghur/tables/consonants.json";
import harmony from "@/data/grammar/uyghur/tables/harmony.json";
import cases from "@/data/grammar/uyghur/tables/cases.json";
import pluralPossessive from "@/data/grammar/uyghur/tables/plural-possessive.json";
import pronouns from "@/data/grammar/uyghur/tables/pronouns.json";
import numerals from "@/data/grammar/uyghur/tables/numerals.json";
import tensePresent from "@/data/grammar/uyghur/tables/tense-present.json";
import tensePast from "@/data/grammar/uyghur/tables/tense-past.json";
import tenseOther from "@/data/grammar/uyghur/tables/tense-other.json";
import mood from "@/data/grammar/uyghur/tables/mood.json";
import voices from "@/data/grammar/uyghur/tables/voices.json";
import nonfinite from "@/data/grammar/uyghur/tables/nonfinite.json";
import copula from "@/data/grammar/uyghur/tables/copula.json";
import functionWords from "@/data/grammar/uyghur/tables/function-words.json";

import {
  grammarPageSchema,
  manifestSchema,
  type GrammarManifest,
  type GrammarPage,
} from "./grammar-schema";

// Module-load validation — fail the build loudly if any file drifts.
const manifest: GrammarManifest = manifestSchema.parse(rawManifest);

/**
 * Raw JSON imports — typed as `unknown` so the inferred type from
 * `resolveJsonModule` (which widens string literal fields like `kind`
 * to `string`) doesn't leak into the schema parse step. The Zod parse
 * below narrows to the correct discriminated union.
 */
const rawPages: Record<string, unknown> = {
  // Outlines
  overview,
  phonology,
  writing,
  nominal,
  verbal,
  "pronouns-numerals": pronounsNumerals,
  modifiers,
  syntax,
  // Tables
  vowels,
  consonants,
  harmony,
  cases,
  "plural-possessive": pluralPossessive,
  pronouns,
  numerals,
  "tense-present": tensePresent,
  "tense-past": tensePast,
  "tense-other": tenseOther,
  mood,
  voices,
  nonfinite,
  copula,
  "function-words": functionWords,
};

/**
 * Map of page id → parsed page data. Order matches the manifest, which
 * is the canonical reading order of the grammar reference.
 */
const pageMap: Record<string, GrammarPage> = {};
for (const [id, raw] of Object.entries(rawPages)) {
  pageMap[id] = grammarPageSchema.parse(raw);
}

/**
 * Manifest entry — ordered list of all chapter entries (outlines + tables).
 * The manifest is the single source of truth for chapter ordering and TOC.
 */
export function getUyghurManifest(): GrammarManifest {
  return manifest;
}

/**
 * Look up a single page by id. Returns `undefined` for unknown ids.
 */
export function getUyghurPage(id: string): GrammarPage | undefined {
  return pageMap[id];
}

/**
 * All pages in canonical reading order (8 outlines, then 15 tables).
 * Used by the single-page grammar view to render the whole book and
 * by prev/next navigation between chapters.
 */
export function getUyghurAllPages(): GrammarPage[] {
  return [
    ...manifest.outlines.map((entry) => {
      const page = pageMap[entry.id];
      if (!page) throw new Error(`Grammar page missing: ${entry.id}`);
      return page;
    }),
    ...manifest.tables.map((entry) => {
      const page = pageMap[entry.id];
      if (!page) throw new Error(`Grammar page missing: ${entry.id}`);
      return page;
    }),
  ];
}
