import { readFileSync } from "node:fs";
import { loadProfile } from "./languages/load";
import { allValidators, hasErrors, formatIssuesAsFeedback } from "./validate";
import type { LessonFile } from "./course-types";

const profile = loadProfile("Uyghur")!;
const lesson = JSON.parse(readFileSync(process.argv[2], "utf8")) as LessonFile;

console.log("=== Deterministic validators ===");
const issues = allValidators(lesson, profile);
if (issues.length === 0) console.log("PASS: no validator issues");
else { console.log("ISSUES:"); console.log(formatIssuesAsFeedback(issues)); }

console.log("\n=== Original-error regression scan ===");
const text = JSON.stringify(lesson);
const originalErrors: Array<[string, string]> = [
  ["كۈتۈپخانا", "Turkish-influenced library"],
  ["ئېشىك", "wrong donkey form"],
  ["ئۇنۇش", "non-standard vowel term"],
  ["ئۇنۇشلار", "non-standard plural"],
  ["ئۇنۇش ماسلىشىش", "wrong harmony term"],
  ["سالاملاشقان", "wrong greeting participle"],
  ["كۆرۈشكەندە", "non-standard farewell"],
  ["ئۇدا", "wrong pronoun locative"],
  ["oquludum", "wrong romanization"],
];
let fails = 0;
for (const [tok, desc] of originalErrors) {
  const hit = text.includes(tok);
  console.log(`${hit ? "FAIL" : " ok "}  ${tok}  (${desc})`);
  if (hit) fails++;
}

console.log("\n=== Required-correct forms (advisory; only relevant when the lesson covers the topic) ===");
const required: Array<[string, string]> = [
  ["ئۈنۈك", "standard vowel term"],
  ["ئۈنۈك ماسلىقى", "standard harmony term"],
  ["كىتابخانا", "standard library"],
  ["كۆرۈشەيلى", "standard farewell"],
  ["سالاملىشىش", "standard greeting noun"],
];
for (const [tok, desc] of required) {
  const hit = text.includes(tok);
  console.log(`${hit ? " ok " : " -- "}  ${tok}  (${desc})`);
}

console.log(`\n=== SUMMARY ===`);
console.log(`Validators: ${hasErrors(issues) ? "HAS ERRORS" : "clean"} | Original forbidden errors present: ${fails}`);
process.exit(fails + (hasErrors(issues) ? 1 : 0));
