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

/** 通用的 action 结果形状。 */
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
  if (!parsed.success) {
    return new ApiError(`Request failed with status ${status}`, status);
  }
  const { error, message, code } = parsed.data;
  const resolvedMessage =
    typeof error === "string"
      ? error
      : (error?.message ?? message ?? `Request failed with status ${status}`);
  const resolvedCode =
    typeof error === "object" && error !== null ? (error.code ?? code ?? null) : (code ?? null);
  return new ApiError(resolvedMessage, status, resolvedCode);
}

async function postAction(
  name: string,
  input: unknown
): Promise<{ response: Response; payload: unknown }> {
  const response = await fetch(`/api/lang/actions/${encodeURIComponent(name)}`, {
    method: "POST",
    credentials: "include",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify(input ?? {}),
  });
  return { response, payload: await readJson(response) };
}

/**
 * POST an action by name and return the `ActionResult<T>` envelope.
 *
 * Transport / HTTP failures throw `ApiError`; a `{ success: false }` business
 * result is returned to the caller.
 */
export async function callAction<T>(name: string, input?: unknown): Promise<ActionResult<T>> {
  const { response, payload } = await postAction(name, input);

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

type SessionUser = z.infer<typeof sessionUserSchema>;
type SessionInfo = z.infer<typeof sessionInfoSchema>;

export interface SessionPayload {
  user: SessionUser | null;
  session: SessionInfo | null;
}

export const EMPTY_SESSION: SessionPayload = { user: null, session: null };

/**
 * Read the same-origin session.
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

const capabilitiesSchema = z.object({ signup: z.boolean(), userProfile: z.boolean() });
export type Capabilities = z.infer<typeof capabilitiesSchema>;

export async function getCapabilities(): Promise<Capabilities> {
  return capabilitiesSchema.parse(await getJson("/api/lang/capabilities"));
}

async function getJson(path: string): Promise<unknown> {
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
