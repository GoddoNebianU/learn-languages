import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { languageProfileSchema, type LanguageProfile } from "./types";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROFILES_DIR = __dirname;

/**
 * Load a language profile by target-language name.
 *
 * Profile files are named by lowercased language name (e.g. "uyghur.json").
 * Returns null when no profile exists — callers decide whether that is fatal
 * (linguistic validation requires one) or skippable.
 */
export function loadProfile(language: string): LanguageProfile | null {
  const slug = language.trim().toLowerCase();
  const path = join(PROFILES_DIR, `${slug}.json`);
  if (!existsSync(path)) return null;
  const raw = JSON.parse(readFileSync(path, "utf8"));
  return languageProfileSchema.parse(raw);
}

export type { LanguageProfile } from "./types";
