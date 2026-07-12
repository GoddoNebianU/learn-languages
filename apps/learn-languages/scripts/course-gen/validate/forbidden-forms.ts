import type { LessonFile } from "../course-types";
import type { LanguageProfile } from "../languages/types";
import type { Issue, Validator } from "./types";

/**
 * Scans every target-language text field for forbidden forms.
 *
 * A forbidden form is a known-wrong string with a known correction (see
 * LanguageProfile.forbiddenForms). This catches Turkish-influenced words,
 * non-standard terminology, wrong morphological forms, etc. — the most
 * concrete and highest-leverage deterministic check.
 */

interface FieldLocation {
  field: string;
  text: string;
}

function collectTextFields(lesson: LessonFile): FieldLocation[] {
  const out: FieldLocation[] = [];
  if (lesson.title) out.push({ field: "title", text: lesson.title });
  if (lesson.article?.body) out.push({ field: "article.body", text: lesson.article.body });
  if (lesson.dialogue?.lines) {
    lesson.dialogue.lines.forEach((line, i) => {
      if (line.text) out.push({ field: `dialogue[${i}].text`, text: line.text });
      if (line.speaker) out.push({ field: `dialogue[${i}].speaker`, text: line.speaker });
    });
  }
  if (lesson.vocabulary?.items) {
    lesson.vocabulary.items.forEach((item, i) => {
      if (item.word) out.push({ field: `vocabulary[${i}].word`, text: item.word });
      if (item.example) out.push({ field: `vocabulary[${i}].example`, text: item.example });
    });
  }
  if (lesson.grammar?.body) out.push({ field: "grammar.body", text: lesson.grammar.body });
  if (lesson.exercises?.questions) {
    lesson.exercises.questions.forEach((q, i) => {
      if (q.question) out.push({ field: `exercises[${i}].question`, text: q.question });
      if (q.explanation) out.push({ field: `exercises[${i}].explanation`, text: q.explanation });
      if (q.options) q.options.forEach((opt, oi) => out.push({ field: `exercises[${i}].options[${oi}]`, text: opt }));
      if (typeof q.answer === "string") out.push({ field: `exercises[${i}].answer`, text: q.answer });
    });
  }
  return out;
}

export const forbiddenFormsValidator: Validator = (lesson, profile): Issue[] => {
  const issues: Issue[] = [];
  const fields = collectTextFields(lesson);
  for (const { field, text } of fields) {
    for (const ff of profile.forbiddenForms) {
      if (text.includes(ff.form)) {
        issues.push({
          severity: "error",
          code: "forbidden-form",
          field,
          message: `出现禁用形式 "${ff.form}"（${ff.reason}）。必须改为 "${ff.useInstead}"。`,
        });
      }
    }
  }
  return issues;
};
