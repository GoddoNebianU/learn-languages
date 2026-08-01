/**
 * T4 smoke test — verify cross-schema reads/writes work after the
 * auth / learn-languages schema split (T1) + Prisma @@schema alignment (T2).
 *
 * Connects straight to the generated Prisma client (NOT @/lib/db) so the
 * result is unaffected by any lang application-layer code that T13 has not
 * fixed yet.
 *
 * Four cross-schema operations (lang tables ↔ auth.user):
 *   1. read auth.user           — identity fields (id / username)
 *   2. decks include user       — learn-languages.decks → auth.user relation
 *   3. follows include follower/following — learn-languages.follows → auth.user
 *   4. activity_logs write+read+delete     — cross-schema write (cleaned up)
 *
 * Exit 0 if all pass, exit 1 on any failure.
 *
 * Usage:
 *   pnpm tsx scripts/db/smoke-cross-schema.ts
 *   DATABASE_URL=xxx pnpm tsx scripts/db/smoke-cross-schema.ts
 */
import { PrismaClient } from "../../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// ----- env: load .env (skips `//` and `#` comments, won't override real env) --
function loadEnvFile(filePath: string): void {
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf8");
  } catch {
    return; // file missing — rely on real process env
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

// Unique marker so write-cleanup is idempotent even across re-runs / crashes.
const SMOKE_MARKER = "__t4_cross_schema_smoke__";

type StepResult = { name: string; ok: boolean; detail: string };

function step(name: string, detail: string, ok: boolean): StepResult {
  const tag = ok ? "PASS" : "FAIL";
  console.log(`[${tag}] ${name} — ${detail}`);
  return { name, ok, detail };
}

async function run(): Promise<StepResult[]> {
  const results: StepResult[] = [];

  // --- Step 1: read auth.user (identity fields) -----------------------------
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

  // --- Step 2: decks include user (cross-schema relation) -------------------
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

  // --- Step 3: follows include follower + following (cross-schema relation) -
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

  // --- Step 4: activity_logs write + read + delete (cross-schema write) -----
  try {
    // Clean any leftover from a previous crash first (idempotent).
    await prisma.activityLog.deleteMany({ where: { action: SMOKE_MARKER } });

    const created = await prisma.activityLog.create({
      data: {
        action: SMOKE_MARKER,
        userId, // null if step 1 had no user; still tests cross-schema write path
        metadata: { ts: new Date().toISOString(), source: "t4-smoke" },
      },
      select: { id: true, action: true, userId: true },
    });

    const readBack = await prisma.activityLog.findUnique({
      where: { id: created.id },
      select: { id: true, action: true, userId: true },
    });

    // Always clean up — never leave test data behind.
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
    // Last-resort cleanup attempt before reporting failure.
    try {
      await prisma.activityLog.deleteMany({ where: { action: SMOKE_MARKER } });
    } catch {
      // ignore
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
