/**
 * Shared Zod schema fragments.
 *
 * Eliminates 8+ copies of visibility enum, 41+ copies of positiveId,
 * and 4+ copies of pagination schema across DTO files and API routes.
 *
 * Note: visibility enum order is unified to ["PUBLIC", "PRIVATE"]
 * (previously some files used ["PRIVATE", "PUBLIC"]).
 */

import z from "zod";

/** Visibility enum — unified order across all DTOs and API routes. */
export const visibilitySchema = z.enum(["PUBLIC", "PRIVATE"]);

/** Positive integer ID — used 41+ times across DTO files. */
export const positiveId = z.number().int().positive();

/** Pagination input schema — limit + offset. */
export const paginationSchema = z.object({
  limit: z.number().int().positive().optional(),
  offset: z.number().int().nonnegative().optional(),
});

/** Extract pagination args for Prisma queries. */
export function paginationArgs(opts: {
  limit?: number;
  offset?: number;
}): { take?: number; skip?: number } {
  return {
    ...(opts.limit !== undefined ? { take: opts.limit } : {}),
    ...(opts.offset !== undefined ? { skip: opts.offset } : {}),
  };
}
