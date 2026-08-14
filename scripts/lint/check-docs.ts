/**
 * AGENTS.md 体系 v2 校验器（pnpm lint:docs，规范见 docs/standards/AGENTS-SYSTEM.md）。
 *
 * 8 项检查（第 8 项由 docs-sync --check 承担，经 package.json 链接在本命令之后）：
 *   1. 链接：markdown 相对链接目标存在 + #锚点 命中目标标题（归一化前缀匹配）
 *   2. 预算：L0≤120 / L1≤160 / L2≤250 / docs/*.md≤250，豁免须注释且被计数上报
 *   3. 路径指针：prose 反引号内的路径样式 token 必须在磁盘上存在（相对文件逐级向上解析）
 *   4. 命令存在：文中 pnpm <script> 必须存在于任一 package.json scripts 或二进制白名单
 *   5. 强制者：反引号内带冒号的脚本名必须真实存在；L1「硬约束」每条顶层 bullet
 *      必须带「强制者:`x`」或「⚠ 未强制」标注（⚠ 计数上报）
 *   6. 结构：apps 各 AGENTS.md 须有 硬约束+维护+generated:commands；L2 须有 Scope:；
 *      docs/*.md 须有 生命周期:（窗口型过期即失败）
 *   7. 墓碑：prose 中出现 已废弃/待清理/TODO 等短语即失败（代码块与行内代码豁免）
 *   8. 生成块新鲜度：scripts/docs-sync.ts --check
 *
 * 用法：tsx scripts/lint/check-docs.ts [文件...]（无参 = 全仓库；传文件 = 单文件模式，
 * 供改造中快速迭代，脚本名并集仍取全仓库）。
 */
import * as fs from "node:fs";
import * as path from "node:path";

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

// ---------- 配置 ----------
const BUDGETS = { L0: 120, L1: 160, L2: 250, DOCS: 250 } as const;
const EXEMPTION_RE = /<!--\s*docs-budget-exemption:\s*([^>]+?)\s*-->/;
const TOMBSTONE_RE =
  /已废弃|待清理|暂未使用|无害可留|待迁移|历史遗留|DEPRECATED|TODO|FIXME/;
/** 路径指针：首段命中这些目录名的 token，解析失败即报错（强声明）；其余仅在恰好可解析时通过。 */
const STRONG_PATH_ROOTS = new Set([
  "apps",
  "packages",
  "scripts",
  "docs",
  "cron",
  "prisma",
  "src",
  "app",
  "public",
  "content",
  "messages",
  "components",
  "lib",
  "modules",
  "hooks",
  "config",
  "styles",
  "generated",
  "tests",
]);
/** pnpm 后可直接跟的安全动词（真实 pnpm 子命令，不做存在性校验）。 */
const PNPM_BIN_WHITELIST = new Set([
  "tsx",
  "prisma",
  "eslint",
  "prettier",
  "tsc",
  "vitest",
  "next",
  "node",
  "docker",
  "corepack",
  "install",
  "add",
  "remove",
  "update",
  "run",
  "exec",
  "dlx",
  "why",
  "list",
  "ls",
  "deploy",
  "init",
  "pack",
  "publish",
  "test",
  "build",
  "lint",
  "dev",
  "start",
]);
/** 冒号脚本名的合法首段——强制者引用只可能是这些前缀（防 `stream:true` 之类的内联配置误报）。 */
const SCRIPT_PREFIXES = new Set([
  "lint",
  "db",
  "docs",
  "dev",
  "format",
  "check",
  "build",
  "test",
  "typecheck",
  "postinstall",
  "prepare",
  "pre",
  "post",
]);
/** pnpm 之后跟随的值型 flag：其下一个 token 是参数不是脚本。 */
const PNPM_VALUE_FLAGS = new Set([
  "--filter",
  "-F",
  "dlx",
  "exec",
  "--dir",
  "-C",
]);

type Level = "L0" | "L1" | "L2" | "DOCS";

interface Fail {
  file: string;
  msg: string;
}

// ---------- 文件收集与分级 ----------
function walkMdFiles(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMdFiles(full, out);
    else if (entry.name.endsWith(".md")) out.push(full);
  }
}

function classify(abs: string): Level | null {
  const rel = path.relative(ROOT, abs);
  if (rel === "AGENTS.md") return "L0";
  if (/^(apps|packages)\/[^/]+\/AGENTS\.md$/.test(rel)) return "L1";
  if (path.basename(abs) === "AGENTS.md") return "L2";
  if (rel.startsWith("docs/")) return "DOCS";
  return null;
}

// ---------- 通用工具 ----------
function stripFences(src: string): string {
  return src.replace(/```[\s\S]*?```/g, "").replace(/~~~[\s\S]*?~~~/g, "");
}
function stripInlineCode(src: string): string {
  return src.replace(/`[^`\n]*`/g, "");
}
/** 归一化：小写 + 只留字母/数字（保留 CJK），供锚点前缀匹配。 */
function norm(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
function headingsOf(file: string): string[] {
  return stripFences(fs.readFileSync(file, "utf8"))
    .split(/\r?\n/)
    .filter((l) => /^#{1,6}\s+/.test(l))
    .map((l) => norm(l.replace(/^#{1,6}\s+/, "").trim()));
}
function relFromRoot(p: string): string {
  return path.relative(ROOT, p) || ".";
}
/** 从文件所在目录逐级向上解析 token，返回首个存在的绝对路径（文件或目录均可）。 */
function resolveUp(fileDir: string, token: string): string | null {
  let dir: string | undefined = fileDir;
  while (dir && dir.startsWith(ROOT)) {
    const cand = path.resolve(dir, token);
    if (fs.existsSync(cand)) return cand;
    if (dir === ROOT) break;
    dir = path.dirname(dir);
  }
  return null;
}
function nearestPackageJson(fileDir: string): string | null {
  let dir: string | undefined = fileDir;
  while (dir && dir.startsWith(ROOT)) {
    const cand = path.join(dir, "package.json");
    if (fs.existsSync(cand)) return cand;
    if (dir === ROOT) break;
    dir = path.dirname(dir);
  }
  return null;
}

// ---------- 脚本名并集（全仓库 package.json，供命令/强制者校验） ----------
function collectScriptUnion(): Set<string> {
  const union = new Set<string>();
  const pkgFiles: string[] = [];
  const walkPkgs = (dir: string, depth: number): void => {
    if (depth > 3) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkPkgs(full, depth + 1);
      else if (entry.name === "package.json") pkgFiles.push(full);
    }
  };
  walkPkgs(ROOT, 0);
  for (const pf of pkgFiles) {
    try {
      const scripts = JSON.parse(fs.readFileSync(pf, "utf8")).scripts as
        Record<string, string> | undefined;
      if (scripts) for (const key of Object.keys(scripts)) union.add(key);
    } catch {
      /* 损坏的 package.json 由别的 lint 管 */
    }
  }
  return union;
}

// ---------- 各项检查 ----------
function checkLinks(
  file: string,
  prose: string,
  fails: Fail[],
  headingCache: Map<string, string[]>,
): number {
  let checked = 0;
  const dir = path.dirname(file);
  for (const m of prose.matchAll(/\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) {
    const raw = m[1].trim();
    if (/^(https?:|mailto:|\/)/.test(raw)) continue;
    const hashIdx = raw.indexOf("#");
    const targetPath = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
    if (!targetPath.endsWith(".md")) continue;
    const anchor = hashIdx >= 0 ? raw.slice(hashIdx + 1) : "";
    const abs = path.resolve(dir, targetPath);
    checked++;
    if (!fs.existsSync(abs)) {
      fails.push({ file, msg: `链接目标不存在 ${raw} → ${relFromRoot(abs)}` });
      continue;
    }
    if (!anchor) continue;
    let headings = headingCache.get(abs);
    if (!headings) {
      headings = headingsOf(abs);
      headingCache.set(abs, headings);
    }
    let ref: string;
    try {
      ref = norm(decodeURIComponent(anchor));
    } catch {
      fails.push({ file, msg: `锚点含非法转义 "#${anchor}"` });
      continue;
    }
    if (ref.length < 3) continue;
    if (!headings.some((h) => h === ref || h.startsWith(ref))) {
      fails.push({
        file,
        msg: `锚点 "#${anchor}" 未命中 ${relFromRoot(abs)} 的任何标题`,
      });
    }
  }
  return checked;
}

function checkBudget(
  file: string,
  text: string,
  level: Level,
  fails: Fail[],
  exemptions: Fail[],
): void {
  const lines = text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
  const limit = BUDGETS[level];
  if (lines <= limit) return;
  const m = text.match(EXEMPTION_RE);
  if (m) {
    exemptions.push({
      file,
      msg: `${lines}/${limit} 行，豁免理由：${m[1].trim()}`,
    });
    return;
  }
  fails.push({
    file,
    msg: `预算超限：${lines} 行 > ${level} 上限 ${limit}（豁免须 <!-- docs-budget-exemption: 理由 -->）`,
  });
}

function checkPathPointers(file: string, prose: string, fails: Fail[]): number {
  let claims = 0;
  for (const m of prose.matchAll(/`([^`\n]+)`/g)) {
    const token = m[1].trim().replace(/:\d+$/, ""); // 允许 file.ts:80 行号后缀
    if (!token.includes("/")) continue;
    if (/[*{}?<>|\s]/.test(token)) continue; // 通配/示例占位
    if (/^(https?:|mailto:)/.test(token)) continue;
    const firstSeg = token.replace(/^(\.+\/)+/, "").split("/")[0];
    const isStrong =
      STRONG_PATH_ROOTS.has(firstSeg) || /^\.{1,2}\//.test(token);
    const resolved = resolveUp(path.dirname(file), token);
    if (resolved) {
      claims++;
      continue;
    }
    if (isStrong) {
      claims++;
      fails.push({ file, msg: `路径指针不存在：\`${token}\`` });
    }
  }
  return claims;
}

function checkCommands(
  file: string,
  fullText: string,
  scriptUnion: Set<string>,
  fails: Fail[],
): number {
  let checked = 0;
  let skipNext = false;
  for (const m of fullText.matchAll(/\bpnpm\s+([^\s`]+)/g)) {
    const token = m[1]
      .replace(/[\u4e00-\u9fff，。；：、）】》].*$/, "")
      .replace(/[.,;:)'""』】）。]+$/, "");
    if (skipNext) {
      skipNext = false;
      continue;
    }
    if (token.startsWith("-")) {
      if (PNPM_VALUE_FLAGS.has(token)) skipNext = true;
      continue;
    }
    if (token.startsWith("<")) continue;
    if (!token.includes(":") && !PNPM_BIN_WHITELIST.has(token)) continue; // prose 里 "pnpm workspace 包" 非命令声明
    checked++;
    if (!scriptUnion.has(token) && !PNPM_BIN_WHITELIST.has(token)) {
      fails.push({
        file,
        msg: `pnpm 命令不存在：\`${token}\`（不在任何 package.json scripts，也不在二进制白名单）`,
      });
    }
  }
  return checked;
}

function checkEnforcers(
  file: string,
  text: string,
  level: Level,
  scriptUnion: Set<string>,
  fails: Fail[],
  warns: Fail[],
): void {
  // 5a：冒号脚本名（lint:xxx / db:xxx 等）必须真实存在——首段限定防 `stream:true` 之类内联配置误报
  for (const m of text.matchAll(/`([a-z][\w-]*:[\w:.-]+)`/gi)) {
    const token = m[1];
    if (token.includes("/")) continue;
    if (!SCRIPT_PREFIXES.has(token.split(":")[0])) continue;
    if (!scriptUnion.has(token)) {
      fails.push({ file, msg: `强制者/脚本名不存在：\`${token}\`` });
    }
  }
  // 5b：L1 的「硬约束」每条顶层 bullet 必须标注强制者或 ⚠ 未强制
  if (level !== "L1") return;
  const section = text.match(/^##\s*硬约束\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
  if (!section) return;
  for (const line of section[1].split("\n")) {
    if (!/^- /.test(line)) continue;
    if (/强制者[:：]/.test(line)) continue;
    if (/⚠\s*未强制/.test(line)) {
      warns.push({ file, msg: line.replace(/^-\s*/, "").slice(0, 60) });
      continue;
    }
    fails.push({
      file,
      msg: `硬约束缺强制者标注：${line.replace(/^-\s*/, "").slice(0, 60)}…`,
    });
  }
}

function checkStructure(
  file: string,
  text: string,
  level: Level,
  fails: Fail[],
): void {
  const rel = relFromRoot(file);
  if (level === "L1" && rel.startsWith("apps/")) {
    if (!/^##\s*硬约束\s*$/m.test(text))
      fails.push({ file, msg: "结构缺失：apps L1 须有 `## 硬约束` 节" });
    if (!/^##\s*维护\s*$/m.test(text))
      fails.push({ file, msg: "结构缺失：apps L1 须有 `## 维护` 表" });
    if (!/<!--\s*generated:commands\s*-->/.test(text))
      fails.push({
        file,
        msg: "结构缺失：apps L1 须有 `<!-- generated:commands -->` 块（pnpm docs:sync 生成）",
      });
  }
  if (level === "L2") {
    const head = text.split("\n").slice(0, 12).join("\n");
    if (!/^Scope[:：]/m.test(head))
      fails.push({
        file,
        msg: "结构缺失：L2 头部须有 `Scope:` 行（声明覆盖范围与冲突优先级）",
      });
  }
  if (level === "DOCS") {
    const m = text.match(/^生命周期[:：]\s*(.+)$/m);
    if (!m) {
      fails.push({
        file,
        msg: "结构缺失：docs/*.md 须有 `生命周期: 长期` 或 `生命周期: 窗口 <事件> <YYYY-MM-DD>`",
      });
      return;
    }
    const value = m[1].trim();
    if (value.startsWith("窗口")) {
      const dm = value.match(/(\d{4}-\d{2}-\d{2})/);
      if (dm) {
        const expiry = new Date(`${dm[1]}T23:59:59`);
        if (expiry < new Date())
          fails.push({
            file,
            msg: `ops 文档已过声明窗口（${dm[1]}）：请删或续期`,
          });
      } else {
        fails.push({ file, msg: `窗口型生命周期缺日期：${value}` });
      }
    } else if (!value.startsWith("长期")) {
      fails.push({
        file,
        msg: `生命周期取值非法：${value}（须为 长期 或 窗口 …）`,
      });
    }
  }
}

function checkTombstones(file: string, prose: string, fails: Fail[]): void {
  const clean = stripInlineCode(prose);
  const m = clean.match(TOMBSTONE_RE);
  if (m)
    fails.push({
      file,
      msg: `墓碑短语「${m[0]}」——过时内容当场删除，历史归 git（见 AGENTS-SYSTEM）`,
    });
}

// ---------- main ----------
function main(): void {
  const args = process.argv.slice(2);
  const allMd: string[] = [];
  walkMdFiles(ROOT, allMd);
  const inScope = allMd
    .map((f) => ({ abs: f, level: classify(f) }))
    .filter((x): x is { abs: string; level: Level } => x.level !== null)
    .filter(
      (x) => args.length === 0 || args.some((a) => path.resolve(a) === x.abs),
    );

  const scriptUnion = collectScriptUnion();
  const headingCache = new Map<string, string[]>();
  const fails: Fail[] = [];
  const warns: Fail[] = [];
  const exemptions: Fail[] = [];
  let linksChecked = 0;
  let pathsChecked = 0;
  let cmdsChecked = 0;

  for (const { abs, level } of inScope) {
    const text = fs.readFileSync(abs, "utf8");
    const prose = stripFences(text);
    linksChecked += checkLinks(abs, prose, fails, headingCache);
    checkBudget(abs, text, level, fails, exemptions);
    pathsChecked += checkPathPointers(abs, prose, fails);
    cmdsChecked += checkCommands(abs, text, scriptUnion, fails);
    checkEnforcers(abs, text, level, scriptUnion, fails, warns);
    checkStructure(abs, text, level, fails);
    checkTombstones(abs, prose, fails);
  }

  const relFails = fails.map((f) => ({
    file: relFromRoot(f.file),
    msg: f.msg,
  }));
  console.log(
    `\n=== AGENTS.md 体系校验（${inScope.length} 个文件 / 链接 ${linksChecked} / 路径 ${pathsChecked} / 命令 ${cmdsChecked}）===`,
  );
  if (exemptions.length > 0) {
    console.log(`\n预算豁免（${exemptions.length}，须在 PR 中可见）：`);
    for (const e of exemptions)
      console.log(`  ~ ${relFromRoot(e.file)}: ${e.msg}`);
  }
  if (warns.length > 0) {
    console.log(
      `\n⚠ 未强制约束（${warns.length}，清账目标：写 lint 或写明写不成的理由）：`,
    );
    for (const w of warns) console.log(`  ~ ${relFromRoot(w.file)}: ${w.msg}`);
  }
  if (relFails.length > 0) {
    console.error(`\nFAIL: ${relFails.length} 项：`);
    for (const f of relFails) console.error(`  ✗ ${f.file}: ${f.msg}`);
    process.exit(1);
  }
  console.log(
    `PASS: 8 项检查全绿（豁免 ${exemptions.length} / ⚠ 未强制 ${warns.length}）。`,
  );
}

main();
