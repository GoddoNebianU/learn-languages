import { createLogger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import type { ZodType } from "zod";
import {
  repoFindAiCache,
  repoUpsertAiCache,
  repoDeleteExpiredAiCache,
} from "@/modules/ai-cache/ai-cache-repository";
import { getOperationSchema } from "@/modules/ai-cache/ai-cache-schemas";
import { AI_CACHE } from "@/config/app";

const log = createLogger("ai-cache");

const CLEANUP_PROBABILITY = 0.05;

export function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function makeCacheKey(
  operation: string,
  params: Record<string, string>,
): string {
  const sorted = Object.keys(params).sort();
  const pairs = sorted.map((k) => `${k}=${params[k]}`).join("&");
  return `${operation}:${pairs}`;
}

export async function getCached<T>(
  operation: string,
  params: Record<string, string>,
  schema?: ZodType<T>,
): Promise<T | null> {
  try {
    const key = makeCacheKey(operation, params);
    const entry = await repoFindAiCache(key);
    if (entry === null) return null;

    const ageMs = Date.now() - entry.updatedAt.getTime();
    if (ageMs > AI_CACHE.TTL_MS) {
      log.debug("Cache entry expired, treating as miss", { operation, ageMs });
      return null;
    }

    log.debug("Cache hit", { operation, key });

    const effectiveSchema =
      schema ?? (getOperationSchema(operation) as ZodType<T> | undefined);
    if (effectiveSchema) {
      return effectiveSchema.parse(entry.output);
    }
    return entry.output as T;
  } catch (e) {
    log.warn("Cache read failed, treating as miss", {
      operation,
      error: String(e),
    });
    return null;
  }
}

export async function setCached<T>(
  operation: string,
  params: Record<string, string>,
  output: T,
): Promise<void> {
  try {
    const key = makeCacheKey(operation, params);
    await repoUpsertAiCache(operation, key, params, output);
  } catch (e) {
    log.warn(
      "Cache write failed; next identical request will re-run executor and consume rate-limit quota",
      {
        operation,
        error: String(e),
      },
    );
    return;
  }

  if (Math.random() < CLEANUP_PROBABILITY) {
    cleanupExpiredCache().catch((e) => {
      log.warn("Cache cleanup failed", { error: errorMessage(e) });
    });
  }
}

export async function cleanupExpiredCache(): Promise<number> {
  const expiredBefore = new Date(Date.now() - AI_CACHE.TTL_MS);
  const deleted = await repoDeleteExpiredAiCache(expiredBefore);
  log.debug("Cache cleanup swept expired rows", { deleted });
  return deleted;
}
