import type { LessonFile } from "../course-types";
import type { LanguageProfile } from "../languages/types";
import type { Issue, Validator } from "./types";

/**
 * Consistency check (advisory): flags leaked draft hedges for the pro critic.
 *
 * Two signals, both high-precision:
 *  - A bare question-mark-only parenthetical "（？）" / "(?)" — a pure doubt
 *    marker. (NOT any "X？）": a translated example question like "（这是谁？）"
 *    legitimately ends with ？）, so the broader pattern false-positives.)
 *  - profile.draftHedgePhrases — learner-language self-correction phrases
 *    ("示例有误", "should be", "省略؟").
 *
 * Severity WARN: draft leakage is prose-quality the pro critic (which has
 * explicit instructions) handles better than the flash generate-loop.
 */
const BARE_DOUBT_PARENS = /[（(]\s*[؟?？]\s*[）)]/g;

export const draftDetectionValidator: Validator = (lesson, profile): Issue[] => {
  const body = lesson.grammar?.body;
  if (!body) return [];
  const issues: Issue[] = [];

  if (BARE_DOUBT_PARENS.test(body)) {
    BARE_DOUBT_PARENS.lastIndex = 0;
    issues.push({
      severity: "warn",
      code: "leaked-draft-hedge",
      field: "grammar.body",
      message: "语法正文里出现「（？）」式的纯疑问占位，疑似草稿痕迹，交由审查清除。",
    });
  }

  for (const phrase of profile.draftHedgePhrases ?? []) {
    if (phrase && body.includes(phrase)) {
      issues.push({
        severity: "warn",
        code: "leaked-draft-phrase",
        field: "grammar.body",
        message: `语法正文里出现自我修正痕迹 "${phrase}"。正文必须是最终定稿，交由审查清除。`,
      });
    }
  }
  return issues;
};
