/**
 * lernu.cc 认证宿主的 SSO 重定向守卫。
 *
 * learn-languages 的 `getSafeRedirectPath`（src/lib/safe-redirect.ts）只
 * 接受同源相对路径并拒绝一切绝对 URL——这会破坏 SSO 流程，因为
 * lang/together 会把未认证用户重定向到
 * `https://lernu.cc/login?redirect=https://lang.lernu.cc/decks`，
 * 并期望宿主在登录后把他们送回去。
 *
 * 本守卫安全地打开这一扇门：
 *   - 同源相对路径（`/decks`、`/profile`）直接放行
 *   - origin 属于受信任的 lernu.cc 子域之一
 *     （lernu.cc / lang.lernu.cc / room.lernu.cc）的绝对 URL，
 *     保留其 path/query/hash 后放行
 *   - 其余一切（如 `https://evil.com`、`//evil.com`、`/\evil.com`、
 *     `javascript:...`）返回 null，挫败开放重定向攻击
 *
 * 消费侧（在 `router.push(target)` /
 * `window.location.href = target` / `redirect(target)` 之前）始终使用本守卫。
 */

import { SSO_ORIGINS, SSO_DEV_ORIGINS } from "@lernu/auth-tooling/sso-origins";

const ALLOWED_SSO_ORIGINS = new Set<string>([
  ...SSO_ORIGINS,
  ...(process.env.NODE_ENV === "development" ? SSO_DEV_ORIGINS : []),
]);

/**
 * 返回安全的重定向目标（相对路径 或 位于白名单 lernu.cc 子域上的绝对
 * URL）；输入不安全时返回 null。
 */
export function getSafeSubdomainRedirectPath(target: string | null | undefined): string | null {
  if (!target) return null;

  const trimmed = target.trim();
  if (!trimmed) return null;

  // ── 相对路径分支 ──────────────────────────────────────────────
  // 必须以 "/" 开头，但不能是 "//" 或 "/\"（浏览器会将其当作协议相对 /
  // 反斜杠变体，解析为相对当前 origin）。
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return null;
    try {
      const decoded = decodeURIComponent(trimmed);
      if (!decoded.startsWith("/")) return null;
      if (decoded.startsWith("//") || decoded.startsWith("/\\")) return null;
    } catch {
      return null;
    }
    return trimmed;
  }

  // ── 绝对 URL 分支 ───────────────────────────────────────────────
  // 解析 origin 并与 SSO 白名单匹配。`new URL` 会拒绝
  // 裸主机名（"evil.com"）和非 URL 输入；只有带 scheme 的真正绝对 URL
  // 才能被解析。随后确认 scheme 是 https（或在 dev 下是 http，以放行
  // 本地 SSO 测试用的 http://dev.lernu.cc:* 伪子域），且 host 属于我们的
  // 子域之一（精确匹配——不 wildcard、不带端口、不带 userinfo）。
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  const isDev = process.env.NODE_ENV === "development";
  if (url.protocol !== "https:" && !(isDev && url.protocol === "http:")) return null;
  if (!ALLOWED_SSO_ORIGINS.has(url.origin)) return null;

  // 拒绝内嵌 userinfo（https://user@host）——对这些 host 而言 origin 本就
  // 不含 userinfo，但为防御未来 URL 解析器的怪异行为而保留。
  if (url.username || url.password) return null;

  // 用可信 origin + 解析出的 pathname/search/hash 重建，以防
  // 第二个 origin 借由 path 偷偷混入。
  const safe = url.origin + url.pathname + url.search + url.hash;
  return safe;
}
