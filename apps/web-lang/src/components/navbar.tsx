import { Link, useLocation } from "@tanstack/react-router";
import { t } from "@/lib/i18n";
import { Home, LogOut, Settings, User } from "lucide-react";

import { cn } from "@/ui/cn";
import { NavbarBar, navLinkClassName } from "@/ui/navbar";

import { LanguageSwitcher } from "@/components/language-switcher";
import { MobileMenuSession, UserLink, type NavigationItem } from "@/components/nav-session";
import { loginRedirectUrl } from "@/lib/config";
import { useCapabilities, useSession } from "@/lib/queries";

export function Navbar() {
  const { pathname } = useLocation();
  const capabilities = useCapabilities();
  const session = useSession();

  const isLoggedIn = session.user !== null;
  const profileHref = capabilities.userProfile ? "/settings/profile" : "/settings";

  const loggedInMobileItems: NavigationItem[] = [
    { label: t("navbar.settings"), to: "/settings", icon: <Settings size={18} /> },
    ...(capabilities.userProfile
      ? [{ label: t("navbar.profile"), to: "/settings/profile" as const, icon: <User size={18} /> }]
      : []),
    // 同源登出：/logout 清除 session cookie。
    { label: t("navbar.sign_out"), href: "/logout", icon: <LogOut size={18} /> },
  ];

  const loggedOutMobileItems: NavigationItem[] = [
    { label: t("navbar.settings"), to: "/settings", icon: <Settings size={18} /> },
    { label: t("navbar.sign_in"), href: loginRedirectUrl(pathname), icon: <User size={18} /> },
  ];

  return (
    <NavbarBar>
      <Link to="/" className={cn(navLinkClassName, "hidden! border-b md:block!")}>
        {t("navbar.title")}
      </Link>
      <Link
        to="/"
        className={cn(navLinkClassName, "block! md:hidden!")}
        aria-label={t("navbar.title")}
      >
        <Home size={20} />
      </Link>
      <div className="flex items-center justify-center gap-0.5">
        <LanguageSwitcher />
        <Link to="/settings" className={`${navLinkClassName} hidden! md:block!`}>
          {t("navbar.settings")}
        </Link>
        <UserLink
          profileHref={profileHref}
          profileLabel={capabilities.userProfile ? t("navbar.profile") : t("navbar.settings")}
          signInLabel={t("navbar.sign_in")}
          initialSession={isLoggedIn}
        />
        {isLoggedIn && (
          <a href="/logout" className={`${navLinkClassName} hidden! md:block!`}>
            {t("navbar.sign_out")}
          </a>
        )}
        <div className="md:hidden!">
          <MobileMenuSession
            loggedInItems={loggedInMobileItems}
            loggedOutItems={loggedOutMobileItems}
            initialSession={isLoggedIn}
          />
        </div>
      </div>
    </NavbarBar>
  );
}
