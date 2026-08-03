/**
 * lint:auth — 每个 "use server" 导出都必须执行 auth 检查。
 *
 * 移植自 learn-languages/scripts/lint/check-auth.ts。扫描 `src/` 中以
 * `"use server"` 指令开头的文件，遍历每个导出的 function/const，若其
 * 函数体的前 WINDOW_LINES 行未提及任何 AUTH_PATTERNS 则判定失败。设计上
 * 公开的导出可在其声明正上方加一行 `// @public` 来豁免。
 *
 * learn-everything 是 auth 宿主（login/signup/forgot-password/reset 天然
 * 公开），所以这里大多数合法逻辑都是 `// @public`。此守卫存在的目的是拦截
 * 任何在调用 auth.api.getSession 之前就触碰私有/受限数据的新 server action。
 *
 * 用 `pnpm lint:auth` 运行（任何违规即 exit 1）。
 */
import * as fs from "node:fs";
import * as path from "node:path";

const ROOT = process.cwd();
const WINDOW_LINES = 20;
const PUBLIC_MARKER = "// @public";

// 函数体中出现以下任意一项即视为执行了 auth 检查。
const AUTH_PATTERNS = [
  "auth.api.getSession",
  "getCurrentUserId",
  "requireUserId",
  "requireAdmin",
  "getApiUserId",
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
  if (!src.startsWith('"use server"') && !src.startsWith("'use server'")) continue;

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
  console.error(`  1. Call auth.api.getSession() in the function`);
  console.error(`  2. Add '${PUBLIC_MARKER}' above the export if it is intentionally public`);
  process.exit(1);
}
console.log(`PASS: all server actions have auth checks.`);
