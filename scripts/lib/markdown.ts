import * as fs from "node:fs";
import * as path from "node:path";

/** markdown 遍历共用跳过表（docs 校验与生成块同步的唯一一份）。 */
export const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".omo",
  ".codegraph",
  ".turbo",
  "dist",
]);

export function walkMdFiles(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMdFiles(full, out);
    else if (entry.name.endsWith(".md")) out.push(full);
  }
}
