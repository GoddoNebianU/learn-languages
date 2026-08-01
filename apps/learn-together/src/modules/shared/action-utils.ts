"use server";

import { auth } from "@/lib/auth";
import { UNAUTHORIZED_RESULT } from "@/lib/action-result";
import { headers } from "next/headers";

/**
 * Read the current user's id from the cross-subdomain session cookie.
 *
 * learn-together is a read-only SSO consumer — there is no single-user dev
 * mode here (unlike learn-languages). A missing/expired/invalid cookie yields
 * null; the caller decides whether to redirect to login (route guard) or
 * return UNAUTHORIZED_RESULT (server action via requireUserId).
 *
 * Never throws: a DB/auth hiccup surfaces as null so the page degrades to
 * "logged out" rather than 500ing.
 */
export async function getCurrentUserId(): Promise<string | null> {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Guard for server actions: returns the userId string, or the
 * UNAUTHORIZED_RESULT object if the user is not logged in.
 *
 * Usage:
 *   const auth = await requireUserId();
 *   if (typeof auth !== "string") return auth;
 *   const userId = auth;
 */
export async function requireUserId(): Promise<string | typeof UNAUTHORIZED_RESULT> {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;
  return userId;
}
