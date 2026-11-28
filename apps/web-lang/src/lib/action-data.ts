import type { z } from "zod";

import type { ActionResult } from "@/lib/api";

/**
 * Parse the `data` payload of an action result with Zod.
 *
 * The RPC client only validates the envelope; domain payloads are untrusted
 * JSON and must be narrowed before the UI reads them.
 */
export function parseActionData<T>(schema: z.ZodType<T>, result: ActionResult<unknown>): T | null {
  if (!result.success || result.data === undefined) return null;
  const parsed = schema.safeParse(result.data);
  return parsed.success ? parsed.data : null;
}
