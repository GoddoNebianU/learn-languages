import type { LessonFile } from "../course-types";
import type { LanguageProfile } from "../languages/types";

/**
 * Validator framework.
 *
 * A Validator is a pure function: (lesson, profile) => Issue[].
 * No I/O, no LLM, no side effects — fully deterministic and unit-testable.
 * Validators are composed by `runValidators`, which flattens all issues.
 */

export type Severity = "error" | "warn";

export interface Issue {
  severity: Severity;
  /** Stable machine code, e.g. "forbidden-form". */
  code: string;
  /** Dotted path into the lesson, e.g. "grammar.body", "vocabulary[3].word". */
  field: string;
  /** Human-readable, shown to the LLM as regeneration feedback. */
  message: string;
}

export type Validator = (lesson: LessonFile, profile: LanguageProfile) => Issue[];

export function composeValidators(...validators: Validator[]): Validator {
  return (lesson, profile) => validators.flatMap((v) => v(lesson, profile));
}

export function runValidators(lesson: LessonFile, profile: LanguageProfile, validator: Validator): Issue[] {
  return validator(lesson, profile);
}

export function hasErrors(issues: Issue[]): boolean {
  return issues.some((i) => i.severity === "error");
}

/** Flatten issues into the "上次生成的问题" feedback block for the LLM. */
export function formatIssuesAsFeedback(issues: Issue[]): string {
  const errors = issues.filter((i) => i.severity === "error");
  const warns = issues.filter((i) => i.severity === "warn");
  const lines: string[] = [];
  if (errors.length > 0) {
    lines.push("【必须修正的错误】");
    errors.forEach((e, i) => lines.push(`${i + 1}. [${e.code}] ${e.field}: ${e.message}`));
  }
  if (warns.length > 0) {
    lines.push("【建议修正】");
    warns.forEach((w, i) => lines.push(`${i + 1}. [${w.code}] ${w.field}: ${w.message}`));
  }
  return lines.join("\n");
}
