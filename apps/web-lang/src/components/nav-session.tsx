/**
 * Navbar session cluster（router-aware）。
 *
 * - 内部条目走 TanStack `<Link>`；宿主（lernu.cc）条目走原生 `<a>`。
 * - 登录 URL 经 `loginRedirectUrl(pathname)` 构造，带绝对 redirect 目标。
 */
import type { ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";
import { Menu } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@goddonebianu/design-system/dropdown-menu";
import { navbarIconButtonClassName, navLinkClassName } from "@goddonebianu/design-system/navbar";

import { loginRedirectUrl } from "@/lib/config";

export type NavMenuTo = "/settings" | "/profile";

/** 移动端下拉菜单中的单条导航。`to` = 本地路由，`href` = 外部锚点。 */
export interface NavigationItem {
  label: string;
  icon?: ReactNode;
  to?: NavMenuTo;
  href?: string;
}

export interface UserLinkProps {
  profileHref: NavMenuTo;
  profileLabel: string;
  signInLabel: string;
  initialSession: boolean;
}

export function UserLink({
  profileHref,
  profileLabel,
  signInLabel,
  initialSession,
}: UserLinkProps) {
  const { pathname } = useLocation();

  if (initialSession) {
    return (
      <Link to={profileHref} className={`${navLinkClassName} hidden! md:block!`}>
        {profileLabel}
      </Link>
    );
  }

  return (
    <a href={loginRedirectUrl(pathname)} className={`${navLinkClassName} hidden! md:block!`}>
      {signInLabel}
    </a>
  );
}

export interface MobileMenuSessionProps {
  loggedInItems: NavigationItem[];
  loggedOutItems: NavigationItem[];
  initialSession: boolean;
}

export function MobileMenuSession({
  loggedInItems,
  loggedOutItems,
  initialSession,
}: MobileMenuSessionProps) {
  const { t } = useTranslation();
  const items = initialSession ? loggedInItems : loggedOutItems;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={navbarIconButtonClassName}
          aria-label={t("shared.MobileMenu.openMenu")}
        >
          <Menu size={24} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {items.map((item) =>
          item.to ? (
            <DropdownMenuItem key={item.label} asChild>
              <Link to={item.to}>
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span>{item.label}</span>
              </Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={item.label} asChild>
              <a href={item.href}>
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span>{item.label}</span>
              </a>
            </DropdownMenuItem>
          )
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
