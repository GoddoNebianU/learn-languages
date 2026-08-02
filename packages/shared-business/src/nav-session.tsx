"use client";
import { navLinkClassName } from "@goddonebianu/design-system/navbar";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MobileMenu, type NavigationItem } from "./mobile-menu";

export interface UserLinkProps {
  profileHref: string;
  profileLabel: string;
  signInLabel: string;
  initialSession: boolean;
  signInHref: string;
  appOrigin?: string;
}

export function UserLink({
  profileHref,
  profileLabel,
  signInLabel,
  initialSession,
  signInHref,
  appOrigin,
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

  const fullSignInHref = appOrigin
    ? `${signInHref}?redirect=${encodeURIComponent(appOrigin + (pathname ?? "/"))}`
    : signInHref;

  return (
    <Link
      href={fullSignInHref}
      className={`${navLinkClassName} hidden! md:block!`}
    >
      {signInLabel}
    </Link>
  );
}

export interface MobileMenuSessionProps {
  loggedInItems: NavigationItem[];
  loggedOutItems: NavigationItem[];
  initialSession: boolean;
  variant: "link" | "anchor";
  loginHref?: string;
  appOrigin?: string;
}

export function MobileMenuSession({
  loggedInItems,
  loggedOutItems,
  initialSession,
  variant,
  loginHref,
  appOrigin,
}: MobileMenuSessionProps) {
  const pathname = usePathname();
  const items = initialSession ? loggedInItems : loggedOutItems;

  const resolveHref = (href: string): string => {
    if (href === "/login" && loginHref) {
      return appOrigin
        ? `${loginHref}?redirect=${encodeURIComponent(appOrigin + (pathname ?? "/"))}`
        : loginHref;
    }
    return href;
  };

  return (
    <MobileMenu items={items} variant={variant} resolveHref={resolveHref} />
  );
}
