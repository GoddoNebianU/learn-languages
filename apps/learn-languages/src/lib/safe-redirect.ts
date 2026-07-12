/**
 * Returns a safe same-origin relative redirect path, or null if the input is
 * unsafe. Prevents open-redirect attacks via the `?redirect=` query param by
 * rejecting absolute URLs, protocol-relative URLs (`//host`), backslash
 * variants (`/\host`), and anything that decodes to a scheme.
 *
 * Use on both the consumption side (before `router.push(redirect)`) and the
 * propagation side (before forwarding into another `?redirect=`).
 */
export function getSafeRedirectPath(
  path: string | null | undefined
): string | null {
  if (!path) return null;
  // Must be relative: starts with "/" but not "//" or "/\"
  if (!path.startsWith("/")) return null;
  if (path.startsWith("//") || path.startsWith("/\\")) return null;
  // Reject decoded values that resolve to an absolute URL / scheme
  try {
    const decoded = decodeURIComponent(path);
    if (!decoded.startsWith("/")) return null;
    if (decoded.startsWith("//") || decoded.startsWith("/\\")) return null;
  } catch {
    // Malformed URI sequence — reject
    return null;
  }
  return path;
}
