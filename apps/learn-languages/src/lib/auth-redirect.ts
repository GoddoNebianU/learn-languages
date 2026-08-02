/**
 * Centralized builder for auth URLs hosted on the lernu.cc portal.
 *
 * learn-languages no longer owns its login/signup/logout pages — they live on
 * the `lernu.cc` host (cross-subdomain SSO, see plan learn-together T9/T14).
 * Every "please log in" surface in this app must point there and carry a
 * `?redirect=<absolute current page URL>` so the host can send the user back
 * to the lang subdomain after a successful login. The host's
 * `getSafeSubdomainRedirectPath` only permits `*.lernu.cc` absolute URLs (plus
 * same-origin relative paths), so the redirect value MUST be absolute.
 *
 * A subdomain cannot delete a parent-domain (`.lernu.cc`) cookie, so sign-out
 * is two-step: lang invalidates the DB session, then redirects here so the
 * host clears the cookie it set.
 *
 * These helpers are SSR-safe: they only read build-time-inlined NEXT_PUBLIC
 * env vars (no `window` access), so they can be called during render of both
 * server and client components.
 */

// Host origin (the lernu.cc portal). Defaulted to the production host so the
// flow works without extra config; override per-environment for local dev
// (NEXT_PUBLIC_LERNU_ORIGIN=http://dev.lernu.cc:43220 to target the local host).
// `||` (not `??`) so an empty-string assignment also falls back — `??` would
// pass `""` through and produce a broken `${""}/login?redirect=...` URL.
const LERNU_ORIGIN = process.env.NEXT_PUBLIC_LERNU_ORIGIN || "https://lernu.cc";

// This app's own public origin, e.g. https://lang.lernu.cc. Reuses the SEO
// base URL so the redirect target is an absolute `*.lernu.cc` URL the host
// recognizes as a sibling subdomain. When unset, falls back to a relative
// path — absolute is REQUIRED for cross-subdomain return after login.
const APP_ORIGIN = process.env.NEXT_PUBLIC_BASE_URL || "";

function absoluteRedirectTarget(currentPath: string): string {
  return APP_ORIGIN ? `${APP_ORIGIN}${currentPath}` : currentPath;
}

/** `https://lernu.cc/login?redirect=<absolute current page URL>`. */
export function loginRedirectUrl(currentPath: string): string {
  const target = absoluteRedirectTarget(currentPath);
  return `${LERNU_ORIGIN}/login?redirect=${encodeURIComponent(target)}`;
}

/** `https://lernu.cc/logout` — host clears the `.lernu.cc` session cookie. */
export function hostLogoutUrl(): string {
  return `${LERNU_ORIGIN}/logout`;
}
