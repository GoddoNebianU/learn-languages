import { navLinkClassName } from "./nav-link-style";
import Link from "next/link";
import { Home, Settings, User } from "lucide-react";
import { LanguageSettings } from "./LanguageSettings";
import { UserLink, MobileMenuSession } from "./NavSession";
import { auth } from "@/lib/auth";
import { hasCapability } from "@/lib/capability";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";


export interface NavigationItem {
  label: string;
  href: string;
  icon?: ReactNode;
  external?: boolean;
}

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
    <div className="flex h-16 w-full items-center justify-between bg-primary-500 px-4 text-white shadow-sm md:px-8">
      <Link href="/" className={`${navLinkClassName} hidden! border-b md:block!`}>
        {t("title")}
      </Link>
      <Link href="/" className={`${navLinkClassName} block! md:hidden!`}>
        <Home size={20} />
      </Link>
      <div className="flex items-center justify-center gap-0.5">
        <LanguageSettings />
        <Link href="/settings" className={`${navLinkClassName} hidden! md:block!`}>
          {t("settings")}
        </Link>
        <UserLink
          profileLabel={t("profile")}
          signInLabel={t("sign_in")}
          settingsLabel={t("settings")}
          initialSession={isLoggedIn}
        />
        <div className="md:hidden!">
          <MobileMenuSession
            loggedInItems={loggedInMobileItems}
            loggedOutItems={loggedOutMobileItems}
            initialSession={isLoggedIn}
          />
        </div>
      </div>
    </div>
  );
}
