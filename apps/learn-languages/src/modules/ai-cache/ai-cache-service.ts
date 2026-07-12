import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { Prisma } from "../../../generated/prisma/client";
import type { ZodType } from "zod";

const log = createLogger("ai-cache");

export function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function makeCacheKey(operation: string, params: Record<string, string>): string {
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
    const entry = await prisma.aiCache.findUnique({
      where: { cacheKey: key },
      select: { output: true },
    });
    if (entry) {
      log.debug("Cache hit", { operation, key });
      if (schema) {
        return schema.parse(entry.output);
      }
      return entry.output as T;
    }
    return null;
  } catch (e) {
    log.warn("Cache read failed, treating as miss", { operation, error: String(e) });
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
    await prisma.aiCache.upsert({
      where: { cacheKey: key },
      create: {
        operation,
        cacheKey: key,
        input: structuredClone(params) as Prisma.InputJsonValue,
        output: structuredClone(output) as Prisma.InputJsonValue,
      },
      update: {
        output: structuredClone(output) as Prisma.InputJsonValue,
      },
    });
  } catch (e) {
    log.warn("Cache write failed, continuing", { operation, error: String(e) });
  }
}
