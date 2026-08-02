"use server";

import { auth } from "@/lib/auth";
import { getSingleUserId } from "@/lib/auth/auth-mode";
import { headers } from "next/headers";

export async function getCurrentUserId(): Promise<string | null> {
  // DEV ONLY — single-user mode bypasses SSO for local development.
  // Hard-blocked in production: even if NEXT_PUBLIC_AUTH_MODE=single is
  // accidentally set in a prod env, this branch never fires.
  if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_AUTH_MODE === "single") {
    return getSingleUserId();
  }
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}
