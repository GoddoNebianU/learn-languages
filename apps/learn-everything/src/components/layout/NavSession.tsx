"use client";

/**
 * learn-everything session cluster — thin re-export from shared-business.
 *
 * learn-everything is the SSO HOST: it owns /login and /profile as local
 * routes, so the sign-in href is a static "/login" (no cross-origin redirect).
 * The MobileMenu uses next/link (variant="link") for local routes.
 *
 * Kept as a local file so the existing `import { UserLink, MobileMenuSession }`
 * sites in Navbar.tsx stay unchanged.
 */
export { UserLink, MobileMenuSession } from "@lernu/shared-business/nav-session";
