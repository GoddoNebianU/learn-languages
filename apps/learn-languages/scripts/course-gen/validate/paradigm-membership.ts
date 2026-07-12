import type { LessonFile } from "../course-types";
import type { LanguageProfile } from "../languages/types";
import { scriptLetterRange } from "../course-validate";
import type { Issue, Validator } from "./types";

/**
 * Authority check (advisory): flags morphemes presented in a paradigm table
 * that are not DECLARED in the profile.
 *
 * Universal and language-agnostic. Builds the canonical morpheme set from
 * profile.suffixParadigms, parses markdown tables in grammar.body, and warns
 * on any short hyphenated script-token in a morpheme-definition cell that is
 * not declared (and not a declared word).
 *
 * Severity is WARN, not ERROR: this is an Authority question ("is this morpheme
 * real?"), which depends on the profile being complete. A multi-lesson course
 * legitimately introduces suffixes the profile hasn't catalogued yet (verb
 * tenses, participles…), so a hard block would false-positive on correct
 * content. Hallucinated morphemes are instead adjudicated by the pro critic,
 * which has the profile's reference block and checklist. The definite
 * consistency errors (forbidden forms, leaked drafts, incomplete closed sets)
 * remain ERRORs elsewhere.
 */
const MORPHEME_MAX_LEN = 5;

function isShortScriptRun(s: string, letters: RegExp): boolean {
  return s.length > 0 && [...s].length <= MORPHEME_MAX_LEN && [...s].every((ch) => letters.test(ch));
}

function buildDeclaredMorphemes(profile: LanguageProfile, letters: RegExp): Set<string> {
  const set = new Set<string>();
  for (const p of profile.suffixParadigms) {
    for (const f of p.forms) {
      for (const piece of f.suffix.split(/[/,，、\s]+/)) {
        const stem = piece.replace(/^-+/, "").trim();
        if (isShortScriptRun(stem, letters)) set.add(stem);
      }
    }
  }
  return set;
}

function buildDeclaredWords(profile: LanguageProfile): Set<string> {
  const set = new Set<string>();
  for (const w of profile.standardLexicon) set.add(w.native);
  for (const t of profile.terminology) set.add(t.native);
  return set;
}

function extractCellMorphemes(cell: string, letters: RegExp): string[] {
  const stripped = cell
    .replace(/\([^)]*\)/g, "")
    .replace(/（[^）]*）/g, "")
    .replace(/\s+/g, "");
  if (!stripped.includes("-")) return [];
  const onlyMorphemeChars = [...stripped].every((ch) => letters.test(ch) || ch === "-" || ch === "/");
  if (!onlyMorphemeChars) return [];
  return stripped
    .split("/")
    .map((s) => s.replace(/^-+/, "").trim())
    .filter((s) => isShortScriptRun(s, letters));
}

export const paradigmMembershipValidator: Validator = (lesson, profile): Issue[] => {
  const body = lesson.grammar?.body;
  if (!body) return [];
  const letters = scriptLetterRange(profile.script);
  if (!letters) return [];
  const declared = buildDeclaredMorphemes(profile, letters);
  const declaredWords = buildDeclaredWords(profile);
  if (declared.size === 0) return [];

  const issues: Issue[] = [];
  const seen = new Set<string>();
  for (const row of body.split("\n").filter((line) => line.includes("|"))) {
    for (const cell of row.split("|").map((c) => c.trim())) {
      for (const morpheme of extractCellMorphemes(cell, letters)) {
        if (declared.has(morpheme) || declaredWords.has(morpheme)) continue;
        if (seen.has(morpheme)) continue;
        seen.add(morpheme);
          issues.push({
            severity: "warn",
            code: "undeclared-morpheme",
            field: "grammar.body",
            message: `后缀/语素 "${morpheme}" 出现在范式表里，但未在 profile 的 suffixParadigms 中声明。可能是幻觉变体（交由审查核对），也可能是课程引入的 profile 尚未收录的新后缀（合法）。`,
          });
      }
    }
  }
  return issues;
};
