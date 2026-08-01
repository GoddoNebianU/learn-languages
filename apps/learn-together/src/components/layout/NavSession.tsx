"use client";

import { navLinkClassName } from "@goddonebianu/design-system/navbar";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth/auth-client";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { MobileMenu } from "./MobileMenu";
import type { NavigationItem } from "./Navbar";

// isPending bridges the gap before the client-side session query resolves:
// show the server-derived initialSession to avoid a logged-in→out flash.
function useIsLoggedIn(initialSession: boolean) {
  const { data: session, isPending } = authClient.useSession();
  return isPending ? initialSession : !!session;
}

interface UserLinkProps {
  profileLabel: string;
  signInLabel: string;
  initialSession: boolean;
}

export function UserLink({ profileLabel, signInLabel, initialSession }: UserLinkProps) {
  const pathname = usePathname();
  const isLoggedIn = useIsLoggedIn(initialSession);

  if (isLoggedIn) {
    return (
      <Link href="/profile" className={`${navLinkClassName} hidden! md:block!`}>
        {profileLabel}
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
