"use client";

/**
 * learn-languages session cluster — thin re-export from shared-business.
 *
 * learn-languages is an auth CONSUMER: /login is a marker resolved to the
 * cross-origin host URL via loginRedirectUrl(pathname). The MobileMenu uses
 * <a> (variant="anchor") because items like "/login" resolve to absolute
 * lernu.cc URLs.
 *
 * Kept as a local file so the existing `import { UserLink, MobileMenuSession }`
 * sites in Navbar.tsx stay unchanged.
 */
export { UserLink, MobileMenuSession } from "@lernu/shared-business/nav-session";
