import * as fs from "node:fs";
import * as path from "node:path";

const ROOT = process.cwd();
const WINDOW_LINES = 20;
const PUBLIC_MARKER = "// @public";

const AUTH_PATTERNS = [
  "getCurrentUserId",
  "verifyAdminSession",
  "checkCourseOwnership",
  "checkChapterOwnership",
  "checkChapterItemOwnership",
  "checkDeckOwnership",
  "serviceCheckOwnership",
  "getApiUserId",
  "callAI",
];

function walk(dir: string, out: string[]) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "generated") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.ts$/.test(entry.name)) out.push(full);
  }
}

const files: string[] = [];
walk("src", files);

type Finding = { file: string; fn: string; line: number };
const findings: Finding[] = [];

for (const filePath of files) {
  const src = fs.readFileSync(filePath, "utf8");
  if (!src.includes('"use server"')) continue;
  if (src.startsWith(PUBLIC_MARKER) || src.includes("\n" + PUBLIC_MARKER)) continue;

  const lines = src.split("\n");
  const fnRegex = /export\s+(?:async\s+)?(?:function|const)\s+(\w+)/g;
  let match: RegExpExecArray | null;

  while ((match = fnRegex.exec(src)) !== null) {
    const fnName = match[1];
    const charIdx = match.index;
    let lineNum = 1;
    for (let i = 0; i < charIdx; i++) if (src[i] === "\n") lineNum++;

    const prevLine = lines[lineNum - 2]?.trim() ?? "";
    if (prevLine === PUBLIC_MARKER) continue;

    const bodyLines = lines.slice(lineNum - 1, lineNum + WINDOW_LINES).join("\n");
    const hasAuth = AUTH_PATTERNS.some((p) => bodyLines.includes(p));
    if (!hasAuth) {
      findings.push({ file: path.relative(ROOT, filePath), fn: fnName, line: lineNum });
    }
  }
}

if (findings.length > 0) {
  console.error(`FAIL: ${findings.length} server action(s) missing auth check:\n`);
  for (const f of findings) console.error(`  ${f.file}:${f.line}  ${f.fn}()`);
  console.error(`\nFix options:`);
  console.error(`  1. Call getCurrentUserId() / callAI() / verifyAdminSession() in the function`);
  console.error(`  2. Add '${PUBLIC_MARKER}' at top of file if ALL exports are intentionally public`);
  process.exit(1);
}
console.log(`PASS: all server actions have auth checks.`);
