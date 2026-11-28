/**
 * Raw RPC helper for the few lang actions whose handlers return a bare value
 * instead of the standard `ActionResult` envelope (`genIPA`, `genLanguage`,
 * `synthesizeTts`) or carry extra top-level fields (`createCard.cardId`).
 *
 * `callAction()` parses the strict envelope; this helper accepts both worlds:
 * - bare payload (string / object / null) → returned as-is
 * - `{ success: true, data }` envelope → unwrapped to `data`
 * - `{ success: false }` envelope / non-2xx → throws {@link ApiError}
 */
import { z } from "zod";

import { ApiError } from "@/lib/api";

const errorEnvelopeSchema = z
  .object({
    error: z
      .union([
        z.string(),
        z.object({
          code: z.string().optional(),
          message: z.string().optional(),
        }),
      ])
      .optional(),
    message: z.string().optional(),
    code: z.string().optional(),
  })
  .passthrough();

const failureSchema = z
  .object({
    success: z.literal(false),
    message: z.string().optional(),
    code: z.string().optional(),
  })
  .passthrough();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function messageFromBody(payload: unknown): string | undefined {
  const parsed = errorEnvelopeSchema.safeParse(payload);
  if (!parsed.success) return undefined;
  if (typeof parsed.data.error === "string") return parsed.data.error;
  if (isRecord(parsed.data.error) && typeof parsed.data.error.message === "string") {
    return parsed.data.error.message;
  }
  return parsed.data.message;
}

function codeFromBody(payload: unknown): string | null {
  const parsed = errorEnvelopeSchema.safeParse(payload);
  if (!parsed.success) return null;
  if (isRecord(parsed.data.error) && typeof parsed.data.error.code === "string") {
    return parsed.data.error.code;
  }
  return typeof parsed.data.code === "string" ? parsed.data.code : null;
}

export async function callRawAction<T>(name: string, input?: unknown): Promise<T> {
  const response = await fetch(`/api/lang/actions/${encodeURIComponent(name)}`, {
    method: "POST",
    credentials: "include",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify(input ?? {}),
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(
      messageFromBody(payload) ?? `Request failed with status ${response.status}`,
      response.status,
      codeFromBody(payload)
    );
  }

  if (isRecord(payload) && typeof payload.success === "boolean") {
    if (!payload.success) {
      const parsed = failureSchema.safeParse(payload);
      throw new ApiError(
        parsed.success ? (parsed.data.message ?? "Request failed") : "Request failed",
        response.status,
        parsed.success ? (parsed.data.code ?? null) : null
      );
    }
    return ("data" in payload ? payload.data : payload) as T;
  }

  return payload as T;
}
