/**
 * 文档链接校验器（pnpm lint:docs）。
 *
 * 扫描仓库内所有 .md 文件中指向 AGENTS.md 的 markdown 链接，校验：
 *   1. 目标文件存在（相对链接路径可解析）。
 *   2. 带 #anchor 的链接：锚点能匹配目标文件的某个标题。
 *
 * 锚点匹配用归一化比对：去掉所有非字母/数字字符（含 CJK）并小写，
 * 参照锚点需等于某个标题的归一化前缀（容错 GitHub slugger 的空格→连字符、
 * 标点剔除等细节）。参照锚点过短（<3 个归一化字符）视为无意义，跳过。
 *
 * 退出码：0 = 全部可解析；1 = 至少一个链接损坏。
 * 用法：pnpm lint:docs（仓库根目录运行）。
 */
import * as fs from "node:fs";
import * as path from "node:path";

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", ".codegraph"]);

function walkMdFiles(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkMdFiles(full, out);
    } else if (entry.name.endsWith(".md")) {
      out.push(full);
    }
  }
}

/** 归一化：小写 + 只留字母/数字（保留 CJK），供锚点比对。 */
function norm(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** 去掉 fenced code block（``` ... ```），避免代码样例被误判为链接。 */
function stripFences(src: string): string {
  return src.replace(/```[\s\S]*?```/g, "");
}

function headingsOf(file: string): string[] {
  return stripFences(fs.readFileSync(file, "utf8"))
    .split(/\r?\n/)
    .filter((line) => /^#{1,6}\s+/.test(line))
    .map((line) => norm(line.replace(/^#{1,6}\s+/, "").trim()));
}

function main(): void {
  const root = process.cwd();
  const mdFiles: string[] = [];
  walkMdFiles(root, mdFiles);
  const headingsCache = new Map<string, string[]>();
  const failures: string[] = [];
  let checked = 0;

  const linkRe = /\[[^\]]*\]\(([^)]+)\)/g;

  for (const file of mdFiles) {
    const src = stripFences(fs.readFileSync(file, "utf8"));
    const dir = path.dirname(file);

    for (const m of src.matchAll(linkRe)) {
      const raw = m[1].trim();
      if (!raw.includes("AGENTS.md")) continue;

      const hashIdx = raw.indexOf("#");
      const targetPath = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
      const anchor = hashIdx >= 0 ? raw.slice(hashIdx + 1) : "";
      const abs = path.resolve(dir, targetPath);
      const relFromRoot = (p: string) => path.relative(root, p) || ".";

      checked++;
      if (!fs.existsSync(abs)) {
        failures.push(
          `${relFromRoot(file)}: 目标不存在 ${raw} → ${relFromRoot(abs)}`,
        );
        continue;
      }
      if (!anchor) continue;

      let headings = headingsCache.get(abs);
      if (!headings) {
        headings = headingsOf(abs);
        headingsCache.set(abs, headings);
      }

      let ref: string;
      try {
        ref = norm(decodeURIComponent(anchor));
      } catch {
        failures.push(`${relFromRoot(file)}: 锚点含非法转义 "#${anchor}"`);
        continue;
      }
      if (ref.length < 3) continue;

      const hit = headings.some((h) => h === ref || h.startsWith(ref));
      if (!hit) {
        failures.push(
          `${relFromRoot(file)}: 锚点 "#${anchor}" 未命中 ${relFromRoot(abs)} 的任何标题`,
        );
      }
    }
  }

  if (failures.length > 0) {
    console.error(
      `FAIL: ${failures.length} 个 AGENTS.md 链接损坏（共检查 ${checked} 个）：`,
    );
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`PASS: ${checked} 个指向 AGENTS.md 的链接全部可解析。`);
}

main();
