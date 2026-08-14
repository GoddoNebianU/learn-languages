/**
 * lint:auth 共享引擎 — 每个 "use server" 导出都必须执行 auth 检查。
 *
 * 扫描 cwd 下 `src/` 中以 `"use server"` 指令开头的 .ts 文件，遍历每个导出的
 * function/const，若从声明行起的 WINDOW_LINES 行窗口内未提及任何 patterns
 * 则判定失败。公开导出可在**声明正上方一行**加 `// @public` 豁免（注意：
 * 豁免作用于单个导出的上一行，不是文件顶部——个别历史脚本提示 "at top of
 * file" 是误导，以此处为准）。
 *
 * 模式集由各 app 注入：宿主（getSession/requireUserId 族）、AI 消费者
 * （getCurrentUserId/callAI 族）、只读消费者（getCurrentUserId/requireUserId）
 * 的合法 auth 入口不同，语义定义在各 app 的 scripts/lint/check-auth.ts 薄包装里。
 *
 * 失败时输出 findings + Fix options 并 exit 1；全部通过输出 PASS。
 */
import * as fs from "node:fs";
import * as path from "node:path";

const SCAN_ROOT = "src";
const WINDOW_LINES = 20;
const PUBLIC_MARKER = "// @public";

export interface AuthCheckOptions {
  /** 输出标签中的 app 名（如 "learn-everything"）。 */
  appName: string;
  /** 函数体窗口内出现任意一项即视为执行了 auth 检查。 */
  patterns: string[];
  /** Fix options 中 app 特有的修复提示（如「调用 getCurrentUserId()」）；
   *  `// @public` 豁免提示由引擎统一附加。 */
  fixHints?: string[];
}

type Finding = { file: string; fn: string; line: number };

function walk(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "generated") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.ts$/.test(entry.name)) out.push(full);
  }
}

export function runAuthCheck(opts: AuthCheckOptions): void {
  const root = process.cwd();
  const files: string[] = [];
  walk(SCAN_ROOT, files);

  const findings: Finding[] = [];
  for (const filePath of files) {
    const src = fs.readFileSync(filePath, "utf8");
    if (!src.startsWith('"use server"') && !src.startsWith("'use server'"))
      continue;

    const lines = src.split("\n");
    const fnRegex = /export\s+(?:async\s+)?(?:function|const)\s+(\w+)/g;
    let match: RegExpExecArray | null;

    while ((match = fnRegex.exec(src)) !== null) {
      const fnName = match[1];
      let lineNum = 1;
      for (let i = 0; i < match.index; i++) if (src[i] === "\n") lineNum++;

      const prevLine = lines[lineNum - 2]?.trim() ?? "";
      if (prevLine === PUBLIC_MARKER) continue;

      const bodyLines = lines
        .slice(lineNum - 1, lineNum + WINDOW_LINES)
        .join("\n");
      const hasAuth = opts.patterns.some((p) => bodyLines.includes(p));
      if (!hasAuth) {
        findings.push({
          file: path.relative(root, filePath),
          fn: fnName,
          line: lineNum,
        });
      }
    }
  }

  if (findings.length > 0) {
    console.error(
      `FAIL: ${findings.length} server action(s) missing auth check: [app: ${opts.appName}]\n`,
    );
    for (const f of findings) console.error(`  ${f.file}:${f.line}  ${f.fn}()`);
    const hints = [
      ...(opts.fixHints ?? []),
      `Add '${PUBLIC_MARKER}' above the export if it is intentionally public`,
    ];
    console.error(`\nFix options:`);
    hints.forEach((hint, i) => console.error(`  ${i + 1}. ${hint}`));
    process.exit(1);
  }
  console.log(
    `PASS: all server actions have auth checks. [app: ${opts.appName}]`,
  );
}
