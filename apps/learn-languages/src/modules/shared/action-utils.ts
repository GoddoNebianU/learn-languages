"use server";

import { auth } from "@/lib/auth";
import { getSingleUserId } from "@/lib/auth/auth-mode";
import { headers } from "next/headers";

export async function getCurrentUserId(): Promise<string | null> {
  // 仅 DEV——单用户模式为本地开发绕过 SSO。生产环境硬阻断：即使在 prod 环境里
  // 意外设了 NEXT_PUBLIC_AUTH_MODE=single，本分支也永不触发。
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
