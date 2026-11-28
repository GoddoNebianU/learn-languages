import type { ZodType } from "zod";
import type { Logger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import { getOperationSchema } from "../contracts";
import type { AiCacheRepository } from "./repository";

const CACHE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const CLEANUP_PROBABILITY = 0.05;

export interface AiCache {
  getCached<T>(
    operation: string,
    params: Record<string, string>,
    schema?: ZodType<T>,
  ): Promise<T | null>;
  setCached<T>(
    operation: string,
    params: Record<string, string>,
    output: T,
  ): Promise<void>;
  normalizeText(text: string): string;
}

export function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function makeCacheKey(
  operation: string,
  params: Record<string, string>,
): string {
  const sorted = Object.keys(params).sort();
  const pairs = sorted.map((key) => `${key}=${params[key]}`).join("&");
  return `${operation}:${pairs}`;
}

export function createAiCache(options: {
  repository: AiCacheRepository;
  logger: Logger;
  now?: () => number;
  random?: () => number;
}): AiCache {
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;

  async function cleanupExpiredCache(): Promise<number> {
    const expiredBefore = new Date(now() - CACHE_TTL_MS);
    const deleted = await options.repository.deleteExpired(expiredBefore);
    options.logger.debug("Cache cleanup swept expired rows", { deleted });
    return deleted;
  }

  return {
    normalizeText,

    async getCached<T>(
      operation: string,
      params: Record<string, string>,
      schema?: ZodType<T>,
    ): Promise<T | null> {
      try {
        const key = makeCacheKey(operation, params);
        const entry = await options.repository.find(key);
        if (entry === null) return null;

        const ageMs = now() - entry.updatedAt.getTime();
        if (ageMs > CACHE_TTL_MS) {
          options.logger.debug("Cache entry expired, treating as miss", {
            operation,
            ageMs,
          });
          return null;
        }

        options.logger.debug("Cache hit", { operation, key });
        const effectiveSchema =
          schema ?? (getOperationSchema(operation) as ZodType<T> | undefined);
        if (effectiveSchema) {
          return effectiveSchema.parse(entry.output);
        }
        return entry.output as T;
      } catch (error) {
        options.logger.warn("Cache read failed, treating as miss", {
          operation,
          error: errorMessage(error),
        });
        return null;
      }
    },

    async setCached<T>(
      operation: string,
      params: Record<string, string>,
      output: T,
    ): Promise<void> {
      try {
        const key = makeCacheKey(operation, params);
        await options.repository.upsert(operation, key, params, output);
      } catch (error) {
        options.logger.warn(
          "Cache write failed; next identical request will re-run executor and consume rate-limit quota",
          { operation, error: errorMessage(error) },
        );
        return;
      }

      if (random() < CLEANUP_PROBABILITY) {
        cleanupExpiredCache().catch((error: unknown) => {
          options.logger.warn("Cache cleanup failed", {
            error: errorMessage(error),
          });
        });
      }
    },
  };
}
