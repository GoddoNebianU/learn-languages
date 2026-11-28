import { createLogger as createBaseLogger } from "@/lib/logger";
import type { Logger } from "@/lib/logger";

export type { Logger };

/** 把 `createLogger("name")` 字符串签名适配到结构化 logger。 */
export function createLogger(name: string): Logger {
  return createBaseLogger({ name });
}
