/**
 * 跨 app 不变量密钥校验器。
 *
 * 校验各 app 之间必须保持一致的 secret 是否实际匹配：
 *   1. BETTER_AUTH_SECRET — SSO 宿主（learn-everything）与两个 auth 消费者
 *      （learn-languages、learn-together）必须同值。若不一致，HMAC token
 *      校验会静默失败（SSO cookie 跨 app 解析失败，且不会向用户报错）。
 *   2. CRON_SECRET — cron sidecar（发送
 *      `Authorization: Bearer $CRON_SECRET`）与 learn-together 的
 *      /api/cron/sweep 路由（校验它）之间必须同值。不匹配 → sweep 静默
 *      返回 401，离线 auto-0 / 空房间解散将停止运行。
 *   3. AI_SERVICE_SECRET — learn-languages（callAI 客户端）与 learn-ai
 *      （Bearer 校验中间件）之间必须同值。不匹配 → 所有 AI 调用 401。
 *
 * 每个目标目录的文件解析顺序：
 *   - 若存在则读取 `<dir>/.env`。
 *   - 否则（未加 --strict 时）回退到 `<dir>/.env.example` 并给出醒目警告。
 *   - 否则标记文件缺失（始终视为失败）。
 *
 * 退出码：
 *   0 — 所有不变量成立。
 *   1 — 至少一个不变量被违反（不匹配或文件缺失）。
 *   2 — 用法错误（未知 flag）。
 *
 * 用法：
 *   npx tsx scripts/check-cross-app-invariants.ts [--strict] [--quiet] [--help]
 *
 * 独立运行：仅依赖 Node 内置模块（fs、path、process）。无 app import、
 * 无 dotenv 依赖。解析规则：
 *   - 仅在第一个 '=' 处拆分（值中可能含 '='）。
 *   - 跳过空行及首个非空白字符为 '#' 的行。
 *   - 去除 key 和 value 两端的空白。
 *   - 裸 'KEY=' 得到值 ""（有意为之的空值，与未设置不同）。
 *
 * 路径相对于仓库根目录（从根目录运行时即 process.cwd()），因此
 * `cd /opt/lernu.cc && npx tsx scripts/check-cross-app-invariants.ts`
 * 在 VPS 上可直接运行，CI 也可从 checkout 根目录运行。
 */
import * as fs from "node:fs";
import * as path from "node:path";

interface Target {
  /** 用于 diff 输出的人类可读标签（如 "learn-everything"）。 */
  label: string;
  /** 存放 .env / .env.example 的目录（相对于仓库根目录）。 */
  dir: string;
}

interface Invariant {
  key: string;
  targets: Target[];
}

const INVARIANTS: readonly Invariant[] = [
  {
    key: "BETTER_AUTH_SECRET",
    targets: [
      { label: "learn-everything", dir: "apps/learn-everything" },
      { label: "learn-languages", dir: "apps/learn-languages" },
      { label: "learn-together", dir: "apps/learn-together" },
    ],
  },
  {
    key: "CRON_SECRET",
    targets: [
      { label: "cron", dir: "cron" },
      { label: "learn-together", dir: "apps/learn-together" },
    ],
  },
  {
    key: "AI_SERVICE_SECRET",
    targets: [
      { label: "learn-languages", dir: "apps/learn-languages" },
      { label: "learn-ai", dir: "apps/learn-ai" },
    ],
  },
];

interface Loaded {
  path: string;
  isExample: boolean;
  values: Map<string, string>;
}

function parseEnv(content: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "") continue;
    if (line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    if (key === "") continue;
    const value = line.slice(eq + 1).trim();
    out.set(key, value);
  }
  return out;
}

// 为日志输出脱敏 secret 值。绝不泄露超过一个短前缀——
// secret 不得在 CI 日志或运维终端中以完整形式出现。
function mask(value: string): string {
  if (value === "") return "(empty)";
  if (value.length <= 6) return value[0] + "...";
  return value.slice(0, 6) + "...";
}

// 解析目标的 env 文件。当 .env 和 .env.example 都不存在时返回 null，
// 或在 --strict 模式下 .env 缺失时返回 null（不回退到模板）。
function loadTarget(dir: string, strict: boolean): Loaded | null {
  const absDir = path.join(process.cwd(), dir);
  const envPath = path.join(absDir, ".env");
  const examplePath = path.join(absDir, ".env.example");

  if (fs.existsSync(envPath)) {
    return {
      path: envPath,
      isExample: false,
      values: parseEnv(fs.readFileSync(envPath, "utf8")),
    };
  }

  if (strict) {
    return null;
  }

  if (fs.existsSync(examplePath)) {
    return {
      path: examplePath,
      isExample: true,
      values: parseEnv(fs.readFileSync(examplePath, "utf8")),
    };
  }

  return null;
}

interface ParsedArgs {
  strict: boolean;
  quiet: boolean;
  help: boolean;
  unknown: string[];
}

function parseArgs(argv: string[]): ParsedArgs {
  const res: ParsedArgs = {
    strict: false,
    quiet: false,
    help: false,
    unknown: [],
  };
  for (const arg of argv) {
    if (arg === "--strict") res.strict = true;
    else if (arg === "--quiet") res.quiet = true;
    else if (arg === "--help" || arg === "-h") res.help = true;
    else res.unknown.push(arg);
  }
  return res;
}

const HELP = `用法: npx tsx scripts/check-cross-app-invariants.ts [flags]

校验跨 app 不变量 secret：
  * BETTER_AUTH_SECRET 在 learn-everything + learn-languages + learn-together 之间一致
  * CRON_SECRET 在 cron + learn-together 之间一致
  * AI_SERVICE_SECRET 在 learn-languages + learn-ai 之间一致

Flags:
  --strict   强制要求真实 .env 文件，绝不回退到 .env.example。
  --quiet    静默成功输出（失败和警告仍会打印）。
  --help     显示此帮助并退出。

退出码：0 = OK，1 = 不变量违反，2 = 用法错误。`;

function main(): void {
  const { strict, quiet, help, unknown } = parseArgs(process.argv.slice(2));

  if (help) {
    process.stdout.write(HELP + "\n");
    return;
  }
  if (unknown.length > 0) {
    process.stderr.write(`Unknown flag(s): ${unknown.join(", ")}\n\n`);
    process.stderr.write(HELP + "\n");
    process.exit(2);
  }

  const failures: string[] = [];

  for (const inv of INVARIANTS) {
    // 步骤 1：加载每个目标，对任何回退或缺失文件都输出醒目的 stderr 警告。
    // 无论是否 --quiet，警告都走 stderr——它们是运维信号而非通过/失败文本，
    // 规范要求即使在回退模式下也要给出醒目警告。
    const present: Array<{ label: string; values: Map<string, string> }> = [];
    const missingLabels: string[] = [];

    for (const t of inv.targets) {
      const loaded = loadTarget(t.dir, strict);
      if (loaded === null) {
        missingLabels.push(t.label);
        const envPath = path.join(process.cwd(), t.dir, ".env");
        const examplePath = path.join(process.cwd(), t.dir, ".env.example");
        if (strict) {
          process.stderr.write(
            `WARN: ${inv.key}: .env missing for ${t.label} at ${envPath} (--strict, no .env.example fallback)\n`,
          );
        } else {
          process.stderr.write(
            `WARN: ${inv.key}: no .env and no .env.example found for ${t.label} (looked: ${envPath}, ${examplePath})\n`,
          );
        }
      } else {
        if (loaded.isExample) {
          process.stderr.write(
            `WARN: ${inv.key}: .env absent for ${t.label}; falling back to ${loaded.path}\n`,
          );
        }
        present.push({ label: t.label, values: loaded.values });
      }
    }

    // 步骤 2：文件存在性检查。任何缺失的目标直接判不变量失败；
    // 对不存在的文件做 parity 检查没有意义。
    if (missingLabels.length > 0) {
      failures.push(
        `✗ ${inv.key}: missing env file(s) for: ${missingLabels.join(", ")}`,
      );
      continue;
    }

    // 步骤 3：值 parity。"(unset)" 哨兵值用于区分"文件中无此 key"
    // 与"key 存在但为空"——两者都与 parity 相关。
    const valueByLabel = new Map<string, string>();
    for (const { label, values } of present) {
      const v = values.get(inv.key);
      valueByLabel.set(label, v === undefined ? "(unset)" : v);
    }

    const distinct = new Set(valueByLabel.values());
    if (distinct.size > 1) {
      const parts = inv.targets.map((t) => {
        const v = valueByLabel.get(t.label) ?? "(unset)";
        return `${t.label}=${mask(v)}`;
      });
      failures.push(`✗ ${inv.key} mismatch: ${parts.join(", ")}`);
    }
  }

  if (failures.length > 0) {
    for (const f of failures) process.stdout.write(f + "\n");
    process.stdout.write(
      `\n${failures.length} invariant(s) violated. Review WARN lines above for file-resolution details.\n`,
    );
    process.exit(1);
  }

  if (!quiet) {
    process.stdout.write("✓ invariants OK\n");
  }
}

main();
