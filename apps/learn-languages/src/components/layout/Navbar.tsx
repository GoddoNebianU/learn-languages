import { NavbarShell } from "@lernu/shared-business/navbar-shell";
import type { NavigationItem } from "@lernu/shared-business/mobile-menu";
import { navLinkClassName } from "@goddonebianu/design-system/navbar";
import Link from "next/link";
import { Settings, User } from "lucide-react";
import { LanguageSettings } from "./LanguageSettings";
import { UserLink, MobileMenuSession } from "./NavSession";
import { auth } from "@/lib/auth";
import { hasCapability } from "@/lib/capability";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";

// Re-export so existing local imports of NavigationItem still work.
export type { NavigationItem };

export async function Navbar() {
  const t = await getTranslations("navbar");
  const hasSignup = await hasCapability("signup");
  const hasUserProfile = await hasCapability("userProfile");
  let isLoggedIn: boolean;
  if (!hasSignup) {
    isLoggedIn = true;
  } else {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    isLoggedIn = !!session;
  }

  const loggedInMobileItems: NavigationItem[] = [
    { label: t("settings"), href: "/settings", icon: <Settings size={18} /> },
    ...(hasUserProfile
      ? [{ label: t("profile"), href: "/profile", icon: <User size={18} /> }]
      : []),
  ];

  const loggedOutMobileItems: NavigationItem[] = [
    { label: t("settings"), href: "/settings", icon: <Settings size={18} /> },
    { label: t("sign_in"), href: "/login", icon: <User size={18} /> },
  ];

  return (
    <NavbarShell brandLabel={t("title")}>
      <LanguageSettings />
      <Link href="/settings" className={`${navLinkClassName} hidden! md:block!`}>
        {t("settings")}
      </Link>
      {hasSignup && (
        <UserLink
          profileHref={hasUserProfile ? "/profile" : "/settings"}
          profileLabel={hasUserProfile ? t("profile") : t("settings")}
          signInLabel={t("sign_in")}
          initialSession={isLoggedIn}
          signInHrefBuilder={loginRedirectUrl}
        />
      )}
      <div className="md:hidden!">
        <MobileMenuSession
          loggedInItems={loggedInMobileItems}
          loggedOutItems={loggedOutMobileItems}
          initialSession={isLoggedIn}
          variant="anchor"
          resolveHref={loginRedirectUrl}
        />
      </div>
    </NavbarShell>
  );
}
