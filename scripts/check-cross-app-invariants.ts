/**
 * Cross-app invariant secrets checker.
 *
 * Verifies that secrets which MUST be identical across apps actually match:
 *   1. BETTER_AUTH_SECRET — must match across the SSO host (learn-everything)
 *      and both auth consumers (learn-languages, learn-together). HMAC token
 *      verification breaks silently if these diverge (SSO cookie parsing
 *      fails cross-app with no error surfaced to the user).
 *   2. CRON_SECRET — must match between the cron sidecar (which sends
 *      `Authorization: Bearer $CRON_SECRET`) and learn-together's
 *      /api/cron/sweep route (which validates it). Mismatch → sweep silently
 *      401s and offline auto-0 / empty-room dissolution stop running.
 *
 * File resolution per target dir:
 *   - Read `<dir>/.env` if present.
 *   - Else (without --strict) fall back to `<dir>/.env.example` and warn loudly.
 *   - Else mark the file missing (always a failure).
 *
 * Exit codes:
 *   0 — all invariants hold.
 *   1 — at least one invariant violated (mismatch or missing file).
 *   2 — usage error (unknown flag).
 *
 * Usage:
 *   npx tsx scripts/check-cross-app-invariants.ts [--strict] [--quiet] [--help]
 *
 * Standalone: only Node built-ins (fs, path, process). No app imports, no
 * dotenv dependency. Parsing rules:
 *   - Split on the FIRST '=' only (values may contain '=').
 *   - Skip blank lines and lines whose first non-whitespace char is '#'.
 *   - Trim whitespace around key and value.
 *   - Bare 'KEY=' yields value "" (intentionally empty, distinct from unset).
 *
 * Paths are relative to the repo root (process.cwd() when run from root), so
 * `cd /opt/lernu.cc && npx tsx scripts/check-cross-app-invariants.ts` Just
 * Works on the VPS, and CI can run it from the checkout root.
 */
import * as fs from "node:fs";
import * as path from "node:path";

interface Target {
  /** Human-readable label used in diff output (e.g. "learn-everything"). */
  label: string;
  /** Directory (relative to repo root) holding .env / .env.example. */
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

// Mask a secret value for log output. Never leaks more than a short prefix —
// secrets must not appear in full in CI logs or operator terminals.
function mask(value: string): string {
  if (value === "") return "(empty)";
  if (value.length <= 6) return value[0] + "...";
  return value.slice(0, 6) + "...";
}

// Resolve a target's env file. Returns null when neither .env nor .env.example
// exists, or when .env is absent in --strict mode (no template fallback).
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

const HELP = `Usage: npx tsx scripts/check-cross-app-invariants.ts [flags]

Verifies cross-app invariant secrets:
  * BETTER_AUTH_SECRET parity across learn-everything + learn-languages + learn-together
  * CRON_SECRET parity across cron + learn-together

Flags:
  --strict   Require real .env files; never fall back to .env.example.
  --quiet    Suppress success output (failures and warnings still print).
  --help     Show this help and exit.

Exit codes: 0 = OK, 1 = invariant violation, 2 = usage error.`;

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
    // Step 1: load each target, emitting loud stderr warnings for any
    // fallback or missing file. Warnings go to stderr regardless of --quiet
    // — they are operational signals, not pass/fail text, and the spec
    // requires loud warnings even in fallback mode.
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

    // Step 2: file-presence check. Any missing target fails the invariant
    // outright; no point checking parity against absent files.
    if (missingLabels.length > 0) {
      failures.push(
        `✗ ${inv.key}: missing env file(s) for: ${missingLabels.join(", ")}`,
      );
      continue;
    }

    // Step 3: value parity. "(unset)" sentinel distinguishes "key absent in
    // file" from "key present but empty" — both are parity-relevant.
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
