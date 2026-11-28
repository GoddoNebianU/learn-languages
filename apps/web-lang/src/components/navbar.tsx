/**
 * Navbar：
 * - session 来自 `GET /api/session`（React Query，一次性读取，无轮询）。
 * - capabilities 来自 `GET /api/lang/capabilities`，失败时用
 *   `import.meta.env.VITE_ENABLE_*` 构建期回退。
 * - 内部链接用 TanStack `<Link>`；登录 / 登出走宿主 lernu.cc 的原生锚点。
 */
import { Link, useLocation } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";
import { Home, LogOut, Settings, User } from "lucide-react";

import { cn } from "@goddonebianu/design-system/cn";
import { NavbarBar, navLinkClassName } from "@goddonebianu/design-system/navbar";

import { LanguageSettings } from "@/components/language-settings";
import { MobileMenuSession, UserLink, type NavigationItem } from "@/components/nav-session";
import { hostLogoutUrl, loginRedirectUrl } from "@/lib/config";
import { useCapabilities, useSession } from "@/lib/queries";

export function Navbar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const capabilities = useCapabilities();
  const session = useSession();

  const isLoggedIn = capabilities.signup ? session.user !== null : true;
  const profileHref = capabilities.userProfile ? "/profile" : "/settings";

  const loggedInMobileItems: NavigationItem[] = [
    { label: t("navbar.settings"), to: "/settings", icon: <Settings size={18} /> },
    ...(capabilities.userProfile
      ? [{ label: t("navbar.profile"), to: "/profile" as const, icon: <User size={18} /> }]
      : []),
    // 跨子域登出：宿主 /logout 清除 .lernu.cc cookie（RFC 6265）。
    { label: t("navbar.sign_out"), href: hostLogoutUrl(), icon: <LogOut size={18} /> },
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
        <LanguageSettings />
        <Link to="/settings" className={`${navLinkClassName} hidden! md:block!`}>
          {t("navbar.settings")}
        </Link>
        {capabilities.signup && (
          <UserLink
            profileHref={profileHref}
            profileLabel={capabilities.userProfile ? t("navbar.profile") : t("navbar.settings")}
            signInLabel={t("navbar.sign_in")}
            initialSession={isLoggedIn}
          />
        )}
        {capabilities.signup && isLoggedIn && (
          <a href={hostLogoutUrl()} className={`${navLinkClassName} hidden! md:block!`}>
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
