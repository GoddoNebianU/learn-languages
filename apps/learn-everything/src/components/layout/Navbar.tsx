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

// 重新导出，使现有的 NavigationItem 本地导入仍可工作。
export type { NavigationItem };

export async function Navbar() {
  const t = await getTranslations("navbar");
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const isLoggedIn = !!session;

  // 注意：宿主上尚不存在 /profile 和 /settings 路由。在
  // 它们被加入之前，已登录簇只暴露宿主独有的 /logout 入口
  // （服务端 signOut + 清 cookie，见 app/(auth)/logout）。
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
          signInHref="/login"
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
