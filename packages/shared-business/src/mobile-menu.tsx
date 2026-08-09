"use client";
/* ==========================================================================
 * mobile-menu.tsx — lernu.cc 各 app 共享的移动端下拉菜单
 *
 * 两种渲染变体（各 app 原始 MobileMenu 唯一的结构性差异轴）：
 *   - "link"   : next/link。宿主 app（learn-everything、learn-music）的
 *                条目指向本地路由。
 *   - "anchor" : 原生 <a>。auth 消费者（learn-languages、learn-together）
 *                的 "/login" 标记需解析为跨域宿主 URL
 *                （https://lernu.cc/login?redirect=...）——next/link 反正也会
 *                渲染成外部 <a>，但 anchor 变体让意图更明确，并避免预取
 *                宿主 origin。
 *
 * resolveHref 是可选回调，用于 auth 跳转解析：auth 消费者传入其
 * loginRedirectUrl(pathname)，使 "/login" 标记变为绝对宿主 URL。宿主 app
 * 留空 undefined（条目已是最终的本地路由）。
 *
 * 经 useTranslations("shared.MobileMenu") 读取 aria-label。
 * ========================================================================== */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@goddonebianu/design-system/dropdown-menu";
import { navbarIconButtonClassName } from "@goddonebianu/design-system/navbar";

/** 在移动端下拉菜单中渲染的单条导航条目。 */
export interface NavigationItem {
  label: string;
  href: string;
  icon?: ReactNode;
  external?: boolean;
}

export interface MobileMenuProps {
  items: NavigationItem[];
  /** "link" → next/link（本地路由）；"anchor" → <a>（跨域）。 */
  variant: "link" | "anchor";
  /** 可选的 href 解析器（如 auth 消费者的 loginRedirectUrl）。 */
  resolveHref?: (href: string) => string;
}

export function MobileMenu({ items, variant, resolveHref }: MobileMenuProps) {
  const t = useTranslations("shared.MobileMenu");

  const finalHref = (href: string) => (resolveHref ? resolveHref(href) : href);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={navbarIconButtonClassName}
          aria-label={t("openMenu")}
        >
          <Menu size={24} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {items.map((item, index) => (
          <DropdownMenuItem key={index} asChild>
            {variant === "link" ? (
              <Link href={finalHref(item.href)}>
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span>{item.label}</span>
              </Link>
            ) : (
              <a
                href={finalHref(item.href)}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noopener noreferrer" : undefined}
              >
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span>{item.label}</span>
              </a>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
