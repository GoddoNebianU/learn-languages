/**
 * 源码墓碑守卫：禁止在应用 / 包源码里写"旧实现、已删除、迁移自、移植自、占位页"
 * 这类叙述。历史归 git，当前代码只描述当前事实。
 */
import * as fs from "node:fs";
import * as path from "node:path";

const ROOT = process.cwd();
const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  "generated",
  ".next",
  "data",
  "locales",
]);
const SOURCE = /\.[tc]sx?$|\.css$/;
const TOMBSTONE =
  /已删除|已移除|已废弃|曾是|迁移自|迁移前|移植自|逐字移植|旧实现|旧版|原先在|后续 wave|墓碑|tombstone|migrated from|ported from|old implementation/i;

function walk(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (SOURCE.test(entry.name)) out.push(full);
  }
}

const files: string[] = [];
for (const root of ["apps", "packages"]) {
  const dir = path.join(ROOT, root);
  if (fs.existsSync(dir)) walk(dir, files);
}

const hits: string[] = [];
for (const file of files) {
  const lines = fs.readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    if (TOMBSTONE.test(line)) {
      hits.push(`${path.relative(ROOT, file)}:${index + 1}: ${line.trim()}`);
    }
  });
}

if (hits.length > 0) {
  console.error(`FAIL: ${hits.length} tombstone line(s):`);
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}

console.log(`PASS: ${files.length} source file(s) contain no tombstone text.`);
