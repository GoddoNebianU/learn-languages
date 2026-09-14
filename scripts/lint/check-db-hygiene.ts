/**
 * DB 查询卫生守卫（app 级 `pnpm lint:db-hygiene`，在 app 目录执行；规范见根
 * AGENTS.md「通用代码纪律」DB 查询卫生条目）。
 *
 * 两项检查：
 *   1. prisma/schema.prisma：带 `fields:` 的 `@relation`（FK 侧）必须显式
 *      声明 `onDelete:`——缺省值随 Prisma 版本语义漂移，显式声明才可审计。
 *   2. src 下全部 .ts 文件：每个 `.findMany(` 调用参数必须含 `take:`。有界构造或
 *      语义上必须全量的查询（如按显式 id 列表 IN、必须遍历全部活跃房间）
 *      用行内豁免：`// findmany-no-take: 理由`（写在 findMany 同行或上一行）。
 */
import * as fs from "node:fs";
import * as path from "node:path";

const ROOT = process.cwd();
const WAIVER = "findmany-no-take";

function walkTs(dir: string, out: string[]): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "generated" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTs(full, out);
    else if (entry.name.endsWith(".ts")) out.push(full);
  }
}

/** 从 openIdx（指向 `(`）起做括号配对，跳过字符串字面量，返回闭合括号索引。 */
function matchParen(text: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      const quote = c;
      i++;
      while (i < text.length && text[i] !== quote) {
        if (text[i] === "\\") i++;
        i++;
      }
    } else if (c === "(") {
      depth++;
    } else if (c === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

const fails: string[] = [];

// ---------- 检查 1：schema @relation onDelete ----------
const schemaPath = path.join(ROOT, "prisma", "schema.prisma");
if (fs.existsSync(schemaPath)) {
  const lines = fs.readFileSync(schemaPath, "utf8").split("\n");
  lines.forEach((line, idx) => {
    for (const m of line.matchAll(/@relation\(([^)]*)\)/g)) {
      const args = m[1];
      if (args.includes("fields:") && !args.includes("onDelete:")) {
        fails.push(
          `prisma/schema.prisma:${idx + 1}: FK 侧 @relation 缺显式 onDelete: ${line.trim().slice(0, 70)}`,
        );
      }
    }
  });
}

// ---------- 检查 2：findMany take ----------
const tsFiles: string[] = [];
walkTs(path.join(ROOT, "src"), tsFiles);
for (const file of tsFiles) {
  const text = fs.readFileSync(file, "utf8");
  for (const m of text.matchAll(/\.findMany\(/g)) {
    const close = matchParen(text, m.index + m[0].length - 1);
    if (close === -1) continue; // 语法残缺由 tsc/eslint 管
    const args = text.slice(m.index + m[0].length - 1, close + 1);
    if (/take\s*:/.test(args)) continue;
    const lineStart = text.lastIndexOf("\n", m.index) + 1;
    const lineEnd = text.indexOf("\n", m.index);
    const callLine = text.slice(
      lineStart,
      lineEnd === -1 ? text.length : lineEnd,
    );
    const prevStart = text.lastIndexOf("\n", lineStart - 2) + 1;
    const prevLine = text.slice(prevStart, lineStart - 1);
    if (callLine.includes(WAIVER) || prevLine.includes(WAIVER)) continue;
    const line = text.slice(0, m.index).split("\n").length;
    fails.push(
      `${path.relative(ROOT, file)}:${line}: findMany 无 take:（有界构造/必须全量时用 // ${WAIVER}: 理由 豁免）`,
    );
  }
}

if (fails.length > 0) {
  console.error(`FAIL: DB 查询卫生（${fails.length} 项）：`);
  for (const f of fails) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(
  "PASS: schema FK 侧 onDelete 全显式；findMany 全部带 take 或已豁免。",
);
