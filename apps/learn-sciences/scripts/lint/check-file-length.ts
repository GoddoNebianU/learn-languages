import * as fs from "node:fs";
import * as path from "node:path";

const MAX_LINES = 400;
const ROOT = process.cwd();

// symbols.json is the global symbol-lookup namespace, exempt from the 400-line cap (AGENTS.md §1).
function isSymbolsJson(file: string): boolean {
  const normalized = path.normalize(file).split(path.sep).join("/");
  return /(^|\/)content\/[^/]+\/symbols\.json$/.test(normalized);
}

function walk(dir: string, out: string[], predicate: (name: string) => boolean) {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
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
const isJson = (name: string) => name.endsWith(".json");

// AGENTS.md §1：所有源文件（.ts/.tsx/.css）+ content/**/*.json 须遵守 400 行上限。
// 扫描范围：app/ + src/ + scripts/（源码），content/（数据 JSON）。
const files: string[] = [];
for (const d of ["app", "src", "scripts"]) {
  const dir = path.join(ROOT, d);
  if (fs.existsSync(dir)) walk(dir, files, (n) => isSource(n) || isCss(n));
}
const contentDir = path.join(ROOT, "content");
if (fs.existsSync(contentDir)) {
  walk(contentDir, files, isJson);
}

const violations = files
  .filter((f) => !isSymbolsJson(f))
  .map((f) => ({ file: f, lines: fs.readFileSync(f, "utf8").split("\n").length }))
  .filter((x) => x.lines > MAX_LINES)
  .sort((a, b) => b.lines - a.lines);

if (violations.length > 0) {
  console.error(`FAIL: ${violations.length} file(s) exceed ${MAX_LINES} lines:\n`);
  for (const v of violations) console.error(`  ${v.lines}  ${v.file}`);
  process.exit(1);
}
console.log(`PASS: all ${files.length} source file(s) ≤ ${MAX_LINES} lines.`);
