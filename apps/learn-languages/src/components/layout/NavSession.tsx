"use client";

import { navLinkClassName } from "@goddonebianu/design-system/navbar";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth/auth-client";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { MobileMenu } from "./MobileMenu";
import type { NavigationItem } from "./Navbar";
import { useCapabilityStore, type CapabilityState } from "@/lib/capability/capability-store";

function useIsLoggedIn(initialSession: boolean) {
  const noSignup = !useCapabilityStore((s: CapabilityState) => s.has("signup"));
  const { data: session, isPending } = authClient.useSession();
  if (noSignup) return true;
  return isPending ? initialSession : !!session;
}

interface UserLinkProps {
  profileLabel: string;
  signInLabel: string;
  settingsLabel: string;
  initialSession: boolean;
}

export function UserLink({
  profileLabel,
  signInLabel,
  settingsLabel,
  initialSession,
}: UserLinkProps) {
  const pathname = usePathname();
  const isLoggedIn = useIsLoggedIn(initialSession);
  const hasUserProfile = useCapabilityStore((s: CapabilityState) => s.has("userProfile"));
  const noSignup = !useCapabilityStore((s: CapabilityState) => s.has("signup"));

  if (noSignup) return null;

  if (isLoggedIn) {
    return (
      <Link
        href={hasUserProfile ? "/profile" : "/settings"}
        className={`${navLinkClassName} hidden! md:block!`}
      >
        {hasUserProfile ? profileLabel : settingsLabel}
      </Link>
    );
  }

  return (
    <Link href={loginRedirectUrl(pathname)} className={`${navLinkClassName} hidden! md:block!`}>
      {signInLabel}
    </Link>
  );
}

interface MobileMenuSessionProps {
  loggedInItems: NavigationItem[];
  loggedOutItems: NavigationItem[];
  initialSession: boolean;
}

export function MobileMenuSession({
  loggedInItems,
  loggedOutItems,
  initialSession,
}: MobileMenuSessionProps) {
  const isLoggedIn = useIsLoggedIn(initialSession);
  const items = isLoggedIn ? loggedInItems : loggedOutItems;
  return <MobileMenu items={items} />;
}
