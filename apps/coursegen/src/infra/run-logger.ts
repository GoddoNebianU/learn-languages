import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { RunLogger } from "./ports";

export class JsonlRunLogger implements RunLogger {
  private readonly logPath: string;

  constructor(logsDir: string, namespace: string, slug: string) {
    mkdirSync(logsDir, { recursive: true });
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    this.logPath = join(logsDir, `${namespace}-${slug}-${ts}.jsonl`);
    this.log("logger-init", { namespace, slug, logPath: this.logPath });
  }

  log(step: string, data: Record<string, unknown> = {}): void {
    const entry = JSON.stringify({
      ts: new Date().toISOString(),
      step,
      ...data,
    });
    appendFileSync(this.logPath, entry + "\n", "utf8");
  }
}
