import { NavbarShell } from "@lernu/shared-business/navbar-shell";
import type { NavigationItem } from "@lernu/shared-business/mobile-menu";
import { navLinkClassName } from "@goddonebianu/design-system/navbar";
import { LogOut, User } from "lucide-react";
import { LanguageSettings } from "./LanguageSettings";
import { UserLink, MobileMenuSession } from "@lernu/shared-business/nav-session";
import { auth } from "@/lib/auth";
import { hostLogoutUrl } from "@/lib/auth-redirect";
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

  // /profile and /settings routes do not exist on this consumer. Until they
  // are added, the logged-in cluster exposes only the cross-subdomain sign-out
  // entry — hostLogoutUrl() lands on the host's /logout page, which performs
  // server-side signOut + clears the .lernu.cc cookie (the consumer cannot
  // clear a parent-domain cookie per RFC 6265).
  const loggedInMobileItems: NavigationItem[] = [
    { label: t("sign_out"), href: hostLogoutUrl(), icon: <LogOut size={18} />, external: true },
  ];

  const loggedOutMobileItems: NavigationItem[] = [
    { label: t("sign_in"), href: "/login", icon: <User size={18} /> },
  ];

  return (
    <NavbarShell brandLabel={t("title")}>
      <LanguageSettings />
      {isLoggedIn && (
        <a href={hostLogoutUrl()} className={`${navLinkClassName} hidden! md:block!`}>
          {t("sign_out")}
        </a>
      )}
      {!isLoggedIn && (
        <UserLink
          profileHref="/login"
          profileLabel={t("sign_in")}
          signInLabel={t("sign_in")}
          initialSession={isLoggedIn}
          signInHref={`${process.env.NEXT_PUBLIC_LERNU_ORIGIN || "https://lernu.cc"}/login`}
          appOrigin={process.env.NEXT_PUBLIC_BASE_URL || ""}
        />
      )}
      <div className="md:hidden!">
        <MobileMenuSession
          loggedInItems={loggedInMobileItems}
          loggedOutItems={loggedOutMobileItems}
          initialSession={isLoggedIn}
          variant="anchor"
          loginHref={`${process.env.NEXT_PUBLIC_LERNU_ORIGIN || "https://lernu.cc"}/login`}
          appOrigin={process.env.NEXT_PUBLIC_BASE_URL || ""}
        />
      </div>
    </NavbarShell>
  );
}
