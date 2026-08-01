import { NavbarShell } from "@lernu/shared-business/navbar-shell";
import type { NavigationItem } from "@lernu/shared-business/mobile-menu";
import { Settings, User } from "lucide-react";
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

  const loggedInMobileItems: NavigationItem[] = [
    { label: t("settings"), href: "/settings", icon: <Settings size={18} /> },
    { label: t("profile"), href: "/profile", icon: <User size={18} /> },
  ];

  const loggedOutMobileItems: NavigationItem[] = [
    { label: t("sign_in"), href: "/login", icon: <User size={18} /> },
  ];

  return (
    <NavbarShell brandLabel={t("title")}>
      <LanguageSettings />
      <UserLink
        profileHref="/profile"
        profileLabel={t("profile")}
        signInLabel={t("sign_in")}
        initialSession={isLoggedIn}
        signInHrefBuilder={() => "/login"}
      />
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
