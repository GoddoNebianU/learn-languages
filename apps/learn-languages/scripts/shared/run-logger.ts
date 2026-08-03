/**
 * 生成流水线的 JSONL 运行日志记录器。
 *
 * 对各流水线通用：每个脚本调用 initLogger(namespace, slug) 打开
 * <repo>/logs/<namespace>-<slug>-<timestamp>.jsonl，再调用 log(step, data)
 * 追加结构化条目。模块级状态 — 每进程一个日志（每个生成脚本都是
 * 独立进程）。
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
