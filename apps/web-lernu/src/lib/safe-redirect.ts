/**
 * SSO redirect guard for the auth gateway.
 *
 * Consumers (lang.lernu.cc, music.lernu.cc) send unauthenticated users to
 * `https://lernu.cc/login?redirect=<absolute *.lernu.cc URL>` and expect the
 * gateway to return them after sign-in. This guard reopens exactly that door
 * without becoming an open redirect:
 *
 *   - same-origin relative paths (`/decks`, `/profile`) pass through
 *   - absolute URLs are allowed only for the lernu.cc SSO origins
 *   - everything else (evil.com, //evil.com, /\evil.com, javascript:...) is
 *     rejected with `null`
 */

const PROD_ORIGINS = [
  "https://lernu.cc",
  "https://lang.lernu.cc",
  "https://music.lernu.cc",
] as const;

const DEV_ORIGINS = [
  "http://dev.lernu.cc:43220",
  "http://dev.lernu.cc:43230",
  "http://lang.dev.lernu.cc:43221",
  "http://music.dev.lernu.cc:43222",
] as const;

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

export function getSafeRedirectPath(
  target: string | null | undefined,
): string | null {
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

  const allowedOrigins = new Set<string>([
    ...PROD_ORIGINS,
    ...(import.meta.env.DEV ? DEV_ORIGINS : []),
  ]);

  const isDev = import.meta.env.DEV;
  if (url.protocol !== "https:" && !(isDev && url.protocol === "http:"))
    return null;
  if (!allowedOrigins.has(url.origin)) return null;
  if (url.username || url.password) return null;

  // Rebuild from the verified origin so a second origin cannot smuggle in
  // through path/query.
  return url.origin + url.pathname + url.search + url.hash;
}

/**
 * Full-page navigation is deliberate: signing in rotates the session cookie,
 * and cross-subdomain SSO targets must be loaded by the browser rather than
 * the SPA router.
 */
export function navigateToSafeRedirect(target: string): void {
  window.location.assign(target);
}
