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

// 再导出，使已有的 NavigationItem 本地 import 继续工作。
export type { NavigationItem };

export async function Navbar() {
  const t = await getTranslations("navbar");
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const isLoggedIn = !!session;

  // /profile 和 /settings 路由在这个消费者上不存在。在它们被加上之前，已登录
  // 集群只暴露跨子域登出入口 —— hostLogoutUrl() 落在宿主的 /logout 页面，它执行
  // 服务端 signOut + 清除 .lernu.cc cookie（依 RFC 6265，消费者无法清除父域
  // cookie）。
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
