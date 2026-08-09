"use server";

import { auth } from "@/lib/auth";
import { UNAUTHORIZED_RESULT } from "@/lib/action-result";
import { headers } from "next/headers";

/**
 * 从跨子域 session cookie 读取当前用户的 id。
 *
 * learn-together 是只读 SSO 消费者 —— 这里没有单用户 dev 模式（与
 * learn-languages 不同）。缺失/过期/非法 cookie 返回 null；调用者决定是跳转
 * 登录（路由守卫）还是返回 UNAUTHORIZED_RESULT（server action 经
 * requireUserId）。
 *
 * 永不抛错：DB/auth 抖动以 null 形式暴露，使页面降级为"未登录"而非 500。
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
 * server action 守卫：返回 userId 字符串，或用户未登录时返回
 * UNAUTHORIZED_RESULT 对象。
 *
 * 用法：
 *   const auth = await requireUserId();
 *   if (typeof auth !== "string") return auth;
 *   const userId = auth;
 */
export async function requireUserId(): Promise<string | typeof UNAUTHORIZED_RESULT> {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;
  return userId;
}
