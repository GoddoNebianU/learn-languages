import { NavbarShell } from "@lernu/shared-business/navbar-shell";
import type { NavigationItem } from "@lernu/shared-business/mobile-menu";
import { navLinkClassName } from "@goddonebianu/design-system/navbar";
import Link from "next/link";
import { LogOut, Settings, User } from "lucide-react";
import { LanguageSettings } from "./LanguageSettings";
import { UserLink, MobileMenuSession } from "./NavSession";
import { auth } from "@/lib/auth";
import { hasCapability } from "@/lib/capability";
import { hostLogoutUrl } from "@/lib/auth-redirect";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";

// re-export，使已有的 NavigationItem 本地导入仍可用。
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
    // 跨子域登出：hostLogoutUrl() 落到宿主的 /logout 页，
    // 在服务端执行 signOut + 清除 .lernu.cc cookie
    // （消费者无法清除父域 cookie，见 RFC 6265）。
    { label: t("sign_out"), href: hostLogoutUrl(), icon: <LogOut size={18} />, external: true },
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
          signInHref={`${process.env.NEXT_PUBLIC_LERNU_ORIGIN || "https://lernu.cc"}/login`}
          appOrigin={process.env.NEXT_PUBLIC_BASE_URL || ""}
        />
      )}
      {hasSignup && isLoggedIn && (
        <a href={hostLogoutUrl()} className={`${navLinkClassName} hidden! md:block!`}>
          {t("sign_out")}
        </a>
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
