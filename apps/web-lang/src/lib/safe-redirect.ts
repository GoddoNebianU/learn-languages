/**
 * 登录后跳转守卫（防开放重定向）。
 *
 * 登录页接受 `?redirect=`，只允许：
 *   - 站内相对路径（`/decks`、`/profile`）
 *   - 与当前页面同 origin 的绝对 URL
 *
 * 其他目标（evil.com、//evil.com、/\evil.com、javascript:...）一律拒绝。
 */

function isSafeRelativePath(value: string): boolean {
  if (!value.startsWith("/")) return false;
  if (value.startsWith("//") || value.startsWith("/\\")) return false;
  try {
    const decoded = decodeURIComponent(value);
    if (!decoded.startsWith("/")) return false;
    if (decoded.startsWith("//") || decoded.startsWith("/\\")) return false;
  } catch {
    return false;
  }
  return true;
}

export function getSafeRedirectPath(target: string | null | undefined): string | null {
  if (!target) return null;

  const trimmed = target.trim();
  if (!trimmed) return null;

  if (isSafeRelativePath(trimmed)) return trimmed;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (typeof window === "undefined" || url.origin !== window.location.origin) {
    return null;
  }
  if (url.username || url.password) return null;

  const path = url.pathname + url.search + url.hash;
  return isSafeRelativePath(path) ? path : null;
}

/**
 * 登录会轮换 session cookie，用整页导航而不是 SPA 路由。
 */
export function navigateToSafeRedirect(target: string): void {
  window.location.assign(target);
}
