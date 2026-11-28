import * as fs from "node:fs";
import * as path from "node:path";

const MAX_LINES = 400;
const ROOT = process.cwd();
const SKIP_DIRS = new Set(["node_modules", "dist", "generated", ".next"]);

// symbols.json 是全局符号查表命名空间，豁免 400 行上限（AGENTS.md §1）。
function isSymbolsJson(file: string): boolean {
  const normalized = path.normalize(file).split(path.sep).join("/");
  return /(^|\/)content\/[^/]+\/symbols\.json$/.test(normalized);
}

// lint 工具本身是机器代码，不受应用源码的 400 行上限约束。
function isLintTooling(file: string): boolean {
  const normalized = path.normalize(file).split(path.sep).join("/");
  return /(^|\/)scripts\/lint\//.test(normalized);
}

function walk(
  dir: string,
  out: string[],
  predicate: (name: string) => boolean,
) {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out, predicate);
    } else if (predicate(entry.name)) {
      out.push(full);
    }
  }
}

const isSource = (name: string) => /\.[tc]sx?$/.test(name);
const isCss = (name: string) => name.endsWith(".css");

// 源码文件（.ts/.tsx/.css）<=400 行；课程/语法内容 JSON 与 lint 工具例外。
const files: string[] = [];
for (const d of ["apps", "packages", "scripts"]) {
  const dir = path.join(ROOT, d);
  if (fs.existsSync(dir)) walk(dir, files, (n) => isSource(n) || isCss(n));
}

const violations = files
  .filter((f) => !isSymbolsJson(f) && !isLintTooling(f))
  .map((f) => ({
    file: f,
    lines: fs.readFileSync(f, "utf8").split("\n").length,
  }))
  .filter((x) => x.lines > MAX_LINES)
  .sort((a, b) => b.lines - a.lines);

if (violations.length > 0) {
  console.error(
    `FAIL: ${violations.length} file(s) exceed ${MAX_LINES} lines:\n`,
  );
  for (const v of violations) console.error(`  ${v.lines}  ${v.file}`);
  process.exit(1);
}
console.log(`PASS: all ${files.length} source file(s) ≤ ${MAX_LINES} lines.`);
