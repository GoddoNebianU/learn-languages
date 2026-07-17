/**
 * JSONL run logger for generation pipelines.
 *
 * Generic across pipelines: each script calls initLogger(namespace, slug) to
 * open <repo>/logs/<namespace>-<slug>-<timestamp>.jsonl, then log(step, data)
 * to append structured entries. Module-level state — one log per process
 * (every generation script is its own process).
 */
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOG_DIR = join(__dirname, "..", "..", "logs");

let logPath: string | null = null;

export function initLogger(namespace: string, slug: string): string {
  mkdirSync(LOG_DIR, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  logPath = join(LOG_DIR, `${namespace}-${slug}-${ts}.jsonl`);
  log("logger-init", { namespace, slug, logPath });
  return logPath;
}

export function log(step: string, data: Record<string, unknown> = {}): void {
  const entry = JSON.stringify({ ts: new Date().toISOString(), step, ...data });
  if (logPath) appendFileSync(logPath, entry + "\n", "utf8");
}

export function getLogPath(): string | null {
  return logPath;
}
