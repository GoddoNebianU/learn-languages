"use client";
/* ==========================================================================
 * nav-session.tsx — navbar session cluster shared across lernu.cc auth apps
 *
 * Pure client component — receives ALL data as props (no authClient import,
 * no capability store). The parent Navbar (server component) computes the
 * resolved URLs from its own auth config and passes them in. Session state
 * comes from the server-derived initialSession boolean (login/logout are
 * full page navigations via the lernu.cc host, so the server re-renders the
 * Navbar with fresh session — no client-side session polling needed).
 *
 * Two exports:
 *   - UserLink         : desktop profile/sign-in link (hidden on mobile).
 *   - MobileMenuSession : wraps MobileMenu, picks items by session state.
 *
 * signInHrefBuilder is a function prop (not a static string) because auth
 * consumers (learn-languages, learn-together) need the current pathname to
 * build the cross-origin host login URL via their loginRedirectUrl(pathname).
 * Host apps (learn-everything) pass () => "/login".
 * ========================================================================== */
import { navLinkClassName } from "@goddonebianu/design-system/navbar";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MobileMenu, type NavigationItem } from "./mobile-menu";

// -----------------------------------------------------------------------
// UserLink — desktop profile / sign-in link
// -----------------------------------------------------------------------

export interface UserLinkProps {
  /** Profile page href (e.g. "/profile" or "/settings"). */
  profileHref: string;
  /** Already-translated profile link text. */
  profileLabel: string;
  /** Already-translated sign-in link text. */
  signInLabel: string;
  /** Server-derived initial session state (avoids logged-in→out flash). */
  initialSession: boolean;
  /** Builds the sign-in URL from the current pathname. Auth consumers pass
   * their loginRedirectUrl; host apps pass () => "/login". */
  signInHrefBuilder: (pathname: string) => string;
}

export function UserLink({
  profileHref,
  profileLabel,
  signInLabel,
  initialSession,
  signInHrefBuilder,
}: UserLinkProps) {
  const pathname = usePathname();

  if (initialSession) {
    return (
      <Link
        href={profileHref}
        className={`${navLinkClassName} hidden! md:block!`}
      >
        {profileLabel}
      </Link>
    );
  }

  return (
    <Link
      href={signInHrefBuilder(pathname ?? "/")}
      className={`${navLinkClassName} hidden! md:block!`}
    >
      {signInLabel}
    </Link>
  );
}

// -----------------------------------------------------------------------
// MobileMenuSession — wraps MobileMenu with session-based item selection
// -----------------------------------------------------------------------

export interface MobileMenuSessionProps {
  loggedInItems: NavigationItem[];
  loggedOutItems: NavigationItem[];
  initialSession: boolean;
  /** Mobile rendering variant — see MobileMenuProps.variant. */
  variant: "link" | "anchor";
  /** Optional href resolver forwarded to MobileMenu. */
  resolveHref?: (href: string) => string;
}

export function MobileMenuSession({
  loggedInItems,
  loggedOutItems,
  initialSession,
  variant,
  resolveHref,
}: MobileMenuSessionProps) {
  const items = initialSession ? loggedInItems : loggedOutItems;
  return (
    <MobileMenu items={items} variant={variant} resolveHref={resolveHref} />
  );
}
