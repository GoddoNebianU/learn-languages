/**
 * T4 冒烟测试 — 验证 auth / learn-languages schema 拆分（T1）+
 * Prisma @@schema 对齐（T2）后，跨 schema 的读写是否正常。
 *
 * 直接连生成的 Prisma client（不是 @/lib/db），因此结果不受
 * T13 尚未修复的任何 lang 应用层代码影响。
 *
 * 四项跨 schema 操作（lang 表 ↔ auth.user）：
 *   1. 读取 auth.user           — 身份字段（id / username）
 *   2. decks include user       — learn-languages.decks → auth.user 关联
 *   3. follows include follower/following — learn-languages.follows → auth.user 关联
 *   4. activity_logs 写+读+删除     — 跨 schema 写入（会清理）
 *
 * 全部通过则退出码 0，任一失败则退出码 1。
 *
 * 用法：
 *   pnpm tsx scripts/db/smoke-cross-schema.ts
 *   DATABASE_URL=xxx pnpm tsx scripts/db/smoke-cross-schema.ts
 */
import { PrismaClient } from "../../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// ----- env：加载 .env（跳过 `//` 和 `#` 注释，不覆盖真实 env） --
function loadEnvFile(filePath: string): void {
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf8");
  } catch {
    return; // 文件缺失 — 依赖真实进程 env
  }
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvFile(resolve(__dirname, "../../.env"));

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("FAIL: DATABASE_URL is required (set in env or .env)");
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// 唯一标记，使写入清理幂等，即使跨多次运行 / 崩溃也有效。
const SMOKE_MARKER = "__t4_cross_schema_smoke__";

type StepResult = { name: string; ok: boolean; detail: string };

function step(name: string, detail: string, ok: boolean): StepResult {
  const tag = ok ? "PASS" : "FAIL";
  console.log(`[${tag}] ${name} — ${detail}`);
  return { name, ok, detail };
}

async function run(): Promise<StepResult[]> {
  const results: StepResult[] = [];

  // --- 步骤 1：读取 auth.user（身份字段）-----------------------------
  let userId: string | null = null;
  try {
    const user = await prisma.user.findFirst({
      select: { id: true, username: true, email: true },
    });
    if (user) {
      userId = user.id;
      results.push(
        step(
          "1. read auth.user",
          `id=${user.id} username=${user.username} email=${user.email}`,
          true
        )
      );
    } else {
      results.push(
        step(
          "1. read auth.user",
          "no rows in auth.user (skipped — no identity to FK against in later steps)",
          true
        )
      );
    }
  } catch (e) {
    results.push(step("1. read auth.user", String(e), false));
  }

  // --- 步骤 2：decks include user（跨 schema 关联）-------------------
  try {
    const decks = await prisma.deck.findMany({
      take: 5,
      include: { user: { select: { id: true, username: true } } },
    });
    const withUser = decks.filter((d) => d.user !== null && d.user !== undefined).length;
    results.push(
      step(
        "2. decks include user",
        `${decks.length} decks, ${withUser} resolved user (learn-languages.decks → auth.user)`,
        true
      )
    );
  } catch (e) {
    results.push(step("2. decks include user", String(e), false));
  }

  // --- 步骤 3：follows include follower + following（跨 schema 关联）-
  try {
    const follows = await prisma.follow.findMany({
      take: 5,
      include: {
        follower: { select: { id: true, username: true } },
        following: { select: { id: true, username: true } },
      },
    });
    const resolved = follows.filter((f) => f.follower !== null && f.following !== null).length;
    results.push(
      step(
        "3. follows include follower/following",
        `${follows.length} follows, ${resolved} both ends resolved (learn-languages.follows → auth.user)`,
        true
      )
    );
  } catch (e) {
    results.push(step("3. follows include follower/following", String(e), false));
  }

  // --- 步骤 4：activity_logs 写 + 读 + 删除（跨 schema 写入）-----
  try {
    // 先清理上次崩溃遗留的数据（幂等）。
    await prisma.activityLog.deleteMany({ where: { action: SMOKE_MARKER } });

    const created = await prisma.activityLog.create({
      data: {
        action: SMOKE_MARKER,
        userId, // 若步骤 1 无 user 则为 null；仍会测试跨 schema 写入路径
        metadata: { ts: new Date().toISOString(), source: "t4-smoke" },
      },
      select: { id: true, action: true, userId: true },
    });

    const readBack = await prisma.activityLog.findUnique({
      where: { id: created.id },
      select: { id: true, action: true, userId: true },
    });

    // 始终清理 — 永不残留测试数据。
    const deleted = await prisma.activityLog.deleteMany({
      where: { action: SMOKE_MARKER },
    });

    const ok =
      readBack?.id === created.id && readBack.action === SMOKE_MARKER && deleted.count === 1;
    results.push(
      step(
        "4. activity_logs write+read+delete",
        `inserted id=${created.id}, read back action=${readBack?.action}, deleted ${deleted.count} (userId=${created.userId})`,
        ok
      )
    );
  } catch (e) {
    // 报告失败前的最后一次清理尝试。
    try {
      await prisma.activityLog.deleteMany({ where: { action: SMOKE_MARKER } });
    } catch {
      // 忽略
    }
    results.push(step("4. activity_logs write+read+delete", String(e), false));
  }

  return results;
}

run()
  .then((results) => {
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\n=== ${results.length - failed}/${results.length} steps passed ===`);
    process.exit(failed === 0 ? 0 : 1);
  })
  .catch((e) => {
    console.error("Smoke script crashed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
