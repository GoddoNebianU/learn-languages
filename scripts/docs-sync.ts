/**
 * 生成块同步器（bun run docs:sync；规范见 docs/standards/AGENTS-SYSTEM.md）。
 *
 * 三类生成块，嵌入任意 AGENTS.md / docs/*.md，prose 环绕、块内机器领地：
 *
 *   <!-- generated:commands -->
 *   | 命令 | 执行 |            ← 就近 package.json 的 scripts，「执行」列即描述
 *   <!-- /generated:commands -->
 *
 *   <!-- generated:constants(src="src/config/app.ts") -->
 *   | 常量 | 值 | 含义 |        ← 源文件单行 `export const NAME = 值`（保留原始字面量，
 *   <!-- /generated:constants -->   如 3_000）；「含义」列是人工领地——重新生成时按
 *                                   常量名合并保留，新常量含义列留空（check-docs 提示补全）
 *
 *   <!-- generated:agents-map -->
 *   | 文件 | 层级 | 主题 |      ← 全仓 AGENTS.md 清单（路径/层级/首标题）
 *   <!-- /generated:agents-map -->
 *
 * 用法：
 *   bun scripts/docs-sync.ts          # 重生成并写入（含空块填充）
 *   bun scripts/docs-sync.ts --check  # 只比对，漂移退出码 1（lint:docs 链接在后）
 *
 * 契约：值/命令列是机器领地（人工改动会被覆盖）；constants 的「含义」列是人工领地
 * （重新生成时按行键合并保留）。
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { format } from "prettier";

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".omo",
  ".codegraph",
  ".turbo",
  "dist",
]);
const ROOT = process.cwd();
const CHECK = process.argv.includes("--check");

interface Block {
  kind: string;
  attrs: Record<string, string>;
  start: number;
  end: number;
  oldBody: string;
}

// ---------- 收集 ----------
function walkMdFiles(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMdFiles(full, out);
    else if (entry.name.endsWith(".md")) out.push(full);
  }
}

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const re =
    /<!--\s*generated:([\w-]+)((?:\s+[\w-]+="[^"]*")*)\s*-->\n([\s\S]*?)<!--\s*\/generated:\1\s*-->/g;
  for (const m of text.matchAll(re)) {
    const attrs: Record<string, string> = {};
    for (const am of m[2].matchAll(/([\w-]+)="([^"]*)"/g)) attrs[am[1]] = am[2];
    blocks.push({
      kind: m[1],
      attrs,
      start: m.index ?? 0,
      end: (m.index ?? 0) + m[0].length,
      oldBody: m[3],
    });
  }
  return blocks;
}

// ---------- 三个生成器 ----------
/** markdown 表格单元格内的 `|` 必须转义，否则脚本值里的管道符炸开表格列。 */
function esc(cell: string): string {
  return cell.replace(/\|/g, "\\|");
}

/** 经 prettier 格式化，保证生成块与 `prettier --write` 幂等（lint-staged 不再造成漂移）。 */
async function mdTable(rows: string[][]): Promise<string> {
  const raw =
    `| ${rows[0].map(esc).join(" | ")} |\n` +
    `| ${rows[0].map(() => "---").join(" | ")} |\n` +
    rows
      .slice(1)
      .map((r) => `| ${r.map(esc).join(" | ")} |`)
      .join("\n") +
    "\n";
  const formatted = await format(raw, { parser: "markdown" });
  return formatted.trimEnd() + "\n";
}

function nearestPackageJson(fileDir: string): string {
  let dir: string | undefined = fileDir;
  while (dir && dir.startsWith(ROOT)) {
    const cand = path.join(dir, "package.json");
    if (fs.existsSync(cand)) return cand;
    if (dir === ROOT) break;
    dir = path.dirname(dir);
  }
  return path.join(ROOT, "package.json");
}

async function genCommands(file: string): Promise<string> {
  const pkgPath = nearestPackageJson(path.dirname(file));
  const scripts = (JSON.parse(fs.readFileSync(pkgPath, "utf8")).scripts ??
    {}) as Record<string, string>;
  return mdTable([
    ["命令", "执行"],
    ...Object.entries(scripts).map(([k, v]) => [`\`${k}\``, `\`${v}\``]),
  ]);
}

async function genConstants(
  file: string,
  src: string,
  oldBody: string,
): Promise<string> {
  const abs = path.resolve(path.dirname(file), src);
  if (!fs.existsSync(abs)) return `<!-- 源文件不存在：${src} -->\n`;
  // 人工领地合并保留：旧「含义」列按常量名抢救
  const oldMeanings = new Map<string, string>();
  for (const row of oldBody.matchAll(
    /^\|\s*([A-Z][A-Z0-9_]*)\s*\|[^|]*\|(.*?)\|\s*$/gm,
  )) {
    const meaning = row[2].trim();
    if (meaning) oldMeanings.set(row[1], meaning);
  }
  const consts: Array<{ name: string; value: string }> = [];
  for (const line of fs.readFileSync(abs, "utf8").split("\n")) {
    const m = line.match(
      /^\s*export\s+const\s+([A-Z][A-Z0-9_]*)\s*(?::\s*[\w<>[\]|\s]+)?=\s*(.+?);?\s*$/,
    );
    if (m && !/=>|\bobject\b|\bRecord</.test(m[2]))
      consts.push({ name: m[1], value: m[2].replace(/;$/, "") });
  }
  if (consts.length === 0) return `<!-- 未找到单行标量常量：${src} -->\n`;
  return mdTable([
    ["常量", "值", "含义"],
    ...consts.map((c) => [
      `\`${c.name}\``,
      `\`${c.value}\``,
      oldMeanings.get(c.name) ?? "",
    ]),
  ]);
}

function levelOf(abs: string): string {
  const rel = path.relative(ROOT, abs);
  if (rel === "AGENTS.md") return "L0";
  if (/^(apps|packages)\/[^/]+\/AGENTS\.md$/.test(rel)) return "L1";
  return "L2";
}

async function genAgentsMap(): Promise<string> {
  const all: string[] = [];
  walkMdFiles(ROOT, all);
  const files = all
    .filter((f) => path.basename(f) === "AGENTS.md")
    .sort()
    .map((f) => {
      const first = fs
        .readFileSync(f, "utf8")
        .split("\n")
        .find((l) => l.startsWith("# "));
      return [
        `\`${path.relative(ROOT, f)}\``,
        levelOf(f),
        first?.replace(/^#\s*/, "").trim() ?? "",
      ];
    });
  return mdTable([["文件", "层级", "主题"], ...files]);
}

// ---------- main ----------
async function main(): Promise<void> {
  const all: string[] = [];
  walkMdFiles(ROOT, all);
  const targets = all.filter(
    (f) =>
      path.basename(f) === "AGENTS.md" ||
      path.relative(ROOT, path.dirname(f)).startsWith("docs"),
  );
  let updated = 0;
  let drift = 0;

  for (const file of targets) {
    const text = fs.readFileSync(file, "utf8");
    const blocks = parseBlocks(text);
    if (blocks.length === 0) continue;
    let out = "";
    let cursor = 0;
    let changed = false;
    for (const b of blocks) {
      const body =
        b.kind === "commands"
          ? await genCommands(file)
          : b.kind === "constants"
            ? await genConstants(file, b.attrs.src ?? "", b.oldBody)
            : b.kind === "agents-map"
              ? await genAgentsMap()
              : null;
      out += text.slice(cursor, b.start);
      if (body === null) {
        out += text.slice(b.start, b.end); // 未知类型原样保留
        cursor = b.end;
        continue;
      }
      const block = `<!-- generated:${b.kind}${b.attrs.src ? ` src="${b.attrs.src}"` : ""} -->\n\n${body}\n<!-- /generated:${b.kind} -->`;
      if (block !== text.slice(b.start, b.end)) changed = true;
      out += block;
      cursor = b.end;
    }
    out += text.slice(cursor);
    if (changed) {
      if (CHECK) {
        drift++;
        console.error(
          `  ✗ 漂移：${path.relative(ROOT, file)}（运行 bun run docs:sync）`,
        );
      } else {
        fs.writeFileSync(file, out);
        updated++;
        console.log(`  ↻ 已同步：${path.relative(ROOT, file)}`);
      }
    }
  }

  if (CHECK) {
    if (drift > 0) {
      console.error(`\nFAIL: ${drift} 个文件生成块漂移。`);
      process.exit(1);
    }
    console.log("PASS: 生成块与代码零脱节。");
    return;
  }
  console.log(`\n完成：${updated} 个文件已更新（无标记块的目标文件未动）。`);
}

main();
