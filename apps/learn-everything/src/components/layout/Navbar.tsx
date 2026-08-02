import { NavbarShell } from "@lernu/shared-business/navbar-shell";
import type { NavigationItem } from "@lernu/shared-business/mobile-menu";
import { LogOut, User } from "lucide-react";
import Link from "next/link";
import { navLinkClassName } from "@goddonebianu/design-system/navbar";
import { LanguageSettings } from "./LanguageSettings";
import { UserLink, MobileMenuSession } from "./NavSession";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";

// Re-export so existing local imports of NavigationItem still work.
export type { NavigationItem };

export async function Navbar() {
  const t = await getTranslations("navbar");
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const isLoggedIn = !!session;

  // Note: /profile and /settings routes do not exist on the host yet. Until
  // they are added, the logged-in cluster exposes only the /logout entry that
  // the host owns (server-side signOut + cookie clear, see app/(auth)/logout).
  const loggedInMobileItems: NavigationItem[] = [
    { label: t("sign_out"), href: "/logout", icon: <LogOut size={18} /> },
  ];

  const loggedOutMobileItems: NavigationItem[] = [
    { label: t("sign_in"), href: "/login", icon: <User size={18} /> },
  ];

  return (
    <NavbarShell brandLabel={t("title")}>
      <LanguageSettings />
      {isLoggedIn && (
        <Link href="/logout" className={`${navLinkClassName} hidden! md:block!`}>
          {t("sign_out")}
        </Link>
      )}
      {!isLoggedIn && (
        <UserLink
          profileHref="/login"
          profileLabel={t("sign_in")}
          signInLabel={t("sign_in")}
          initialSession={isLoggedIn}
          signInHrefBuilder={() => "/login"}
        />
      )}
      <div className="md:hidden!">
        <MobileMenuSession
          loggedInItems={loggedInMobileItems}
          loggedOutItems={loggedOutMobileItems}
          initialSession={isLoggedIn}
          variant="link"
        />
      </div>
    </NavbarShell>
  );
}
