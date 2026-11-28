/**
 * Typed RPC client for the Bun/Hono lang API.
 *
 * The server exposes `/api/lang/actions/:name` (RPC-style `ActionResult`) plus
 * `/api/session`. All requests are same-origin: Vite proxies `/api` to the lang
 * host in dev and the gateway serves both SPA + API in production.
 *
 * Wire payloads are parsed with Zod — the browser must not trust them.
 */
import { z } from "zod";

/** 通用的 action 结果形状（与旧 `ActionResult` 保持一致）。 */
export type ActionResult<T = undefined> = {
  success: boolean;
  message: string;
  code?: string;
  data?: T;
};

const actionResultSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  code: z.string().optional(),
  data: z.unknown().optional(),
});

const errorEnvelopeSchema = z.object({
  error: z
    .object({
      code: z.string().optional(),
      message: z.string().optional(),
    })
    .optional(),
});

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(message: string, status: number, code: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function apiErrorFromResponse(payload: unknown, status: number): ApiError {
  const parsed = errorEnvelopeSchema.safeParse(payload);
  if (parsed.success) {
    return new ApiError(
      parsed.data.error?.message ?? `Request failed with status ${status}`,
      status,
      parsed.data.error?.code ?? null
    );
  }
  return new ApiError(`Request failed with status ${status}`, status);
}

/**
 * POST an action by name and return the `ActionResult<T>` envelope.
 *
 * Transport / HTTP failures throw `ApiError`; a `{ success: false }` business
 * result is returned to the caller.
 */
export async function callAction<T>(name: string, input?: unknown): Promise<ActionResult<T>> {
  const response = await fetch(`/api/lang/actions/${encodeURIComponent(name)}`, {
    method: "POST",
    credentials: "include",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify(input ?? {}),
  });

  const payload = await readJson(response);

  if (!response.ok) {
    throw apiErrorFromResponse(payload, response.status);
  }

  const parsed = actionResultSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError("Malformed action response", response.status);
  }

  return {
    success: parsed.data.success,
    message: parsed.data.message,
    code: parsed.data.code,
    data: parsed.data.data as T | undefined,
  };
}

/* -------------------------------------------------------------------------- */
/* Session                                                                    */
/* -------------------------------------------------------------------------- */

const sessionUserSchema = z
  .object({
    id: z.string(),
    email: z.string().nullish(),
    name: z.string().nullish(),
    image: z.string().nullish(),
    username: z.string().nullish(),
    displayUsername: z.string().nullish(),
  })
  .passthrough();

const sessionInfoSchema = z
  .object({
    id: z.string(),
    expiresAt: z.string().nullish(),
  })
  .passthrough();

const sessionPayloadSchema = z.object({
  user: sessionUserSchema.nullable(),
  session: sessionInfoSchema.nullable(),
});

export type SessionUser = z.infer<typeof sessionUserSchema>;
export type SessionInfo = z.infer<typeof sessionInfoSchema>;

export interface SessionPayload {
  user: SessionUser | null;
  session: SessionInfo | null;
}

export const EMPTY_SESSION: SessionPayload = { user: null, session: null };

/**
 * Read the cross-subdomain SSO session.
 *
 * Degrades to a logged-out payload on any failure — navbar rendering must never
 * crash because the gateway is cold or the cookie is absent.
 */
export async function getSession(): Promise<SessionPayload> {
  try {
    const response = await fetch("/api/session", {
      credentials: "include",
      headers: { accept: "application/json" },
    });
    if (!response.ok) return EMPTY_SESSION;

    const parsed = sessionPayloadSchema.safeParse(await readJson(response));
    if (!parsed.success) return EMPTY_SESSION;
    return parsed.data;
  } catch {
    return EMPTY_SESSION;
  }
}

/* -------------------------------------------------------------------------- */
/* Capabilities                                                               */
/* -------------------------------------------------------------------------- */

export interface Capabilities {
  signup: boolean;
  userProfile: boolean;
  social: boolean;
  email: boolean;
}

function envFlag(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  return value === "true";
}

/**
 * Build-time fallback defaults to all features enabled.
 */
export const FALLBACK_CAPABILITIES: Capabilities = {
  signup: envFlag(import.meta.env.VITE_ENABLE_SIGNUP, true),
  userProfile: envFlag(import.meta.env.VITE_ENABLE_USER_PROFILE, true),
  social: envFlag(import.meta.env.VITE_ENABLE_SOCIAL, true),
  email: envFlag(import.meta.env.VITE_ENABLE_EMAIL, true),
};

const capabilitiesSchema = z.record(z.string(), z.boolean());

/**
 * Read feature capabilities from the gateway; fall back to the build-time
 * VITE_ENABLE_* flags on any failure.
 */
export async function getCapabilities(): Promise<Capabilities> {
  try {
    const response = await fetch("/api/lang/capabilities", {
      credentials: "include",
      headers: { accept: "application/json" },
    });
    if (!response.ok) return FALLBACK_CAPABILITIES;

    const parsed = capabilitiesSchema.safeParse(await readJson(response));
    if (!parsed.success) return FALLBACK_CAPABILITIES;

    return {
      signup: parsed.data.signup ?? FALLBACK_CAPABILITIES.signup,
      userProfile: parsed.data.userProfile ?? FALLBACK_CAPABILITIES.userProfile,
      social: parsed.data.social ?? FALLBACK_CAPABILITIES.social,
      email: parsed.data.email ?? FALLBACK_CAPABILITIES.email,
    };
  } catch {
    return FALLBACK_CAPABILITIES;
  }
}

/* -------------------------------------------------------------------------- */
/* Read-only content endpoints                                                */
/* -------------------------------------------------------------------------- */

export async function getJson(path: string): Promise<unknown> {
  const response = await fetch(path, {
    credentials: "include",
    headers: { accept: "application/json" },
  });
  const payload = await readJson(response);
  if (!response.ok) throw apiErrorFromResponse(payload, response.status);
  return payload;
}

const encode = encodeURIComponent;

export const fetchCourses = () => getJson("/api/lang/courses");
export const fetchCourseSearch = (query: string) =>
  getJson(`/api/lang/courses/search?q=${encode(query)}`);
export const fetchCourse = (courseId: string) => getJson(`/api/lang/courses/${encode(courseId)}`);
export const fetchChapters = (courseId: string) =>
  getJson(`/api/lang/courses/${encode(courseId)}/chapters`);
export const fetchChapterItems = (courseId: string, chapterId: string) =>
  getJson(`/api/lang/courses/${encode(courseId)}/chapters/${encode(chapterId)}/items`);
export const fetchChapterVocabulary = (courseId: string, chapterId: string) =>
  getJson(`/api/lang/courses/${encode(courseId)}/chapters/${encode(chapterId)}/vocabulary`);
export const fetchLessonItem = (courseId: string, itemId: string) =>
  getJson(`/api/lang/courses/${encode(courseId)}/items/${encode(itemId)}`);
