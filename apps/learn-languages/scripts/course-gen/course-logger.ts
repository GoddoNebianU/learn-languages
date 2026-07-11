import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOG_DIR = join(__dirname, "..", "..", "logs");

let logPath: string | null = null;

export function initLogger(courseSlug: string): string {
  mkdirSync(LOG_DIR, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  logPath = join(LOG_DIR, `course-gen-${courseSlug}-${ts}.jsonl`);
  log("logger-init", { courseSlug, logPath });
  return logPath;
}

export function log(step: string, data: Record<string, unknown> = {}): void {
  const entry = JSON.stringify({ ts: new Date().toISOString(), step, ...data });
  if (logPath) appendFileSync(logPath, entry + "\n", "utf8");
}

export function getLogPath(): string | null {
  return logPath;
}
