/* ==========================================================================
 * navbar-shell.tsx — 纯展示型导航栏外壳
 *
 * 组合 NavbarBar（design-system）+ 品牌链接 + 右侧工具簇插槽。
 * 各 app 的服务端数据获取（auth session、翻译、能力）保留在各 app 的
 * Navbar 服务端组件中。本外壳提供视觉结构，使品牌处理与右侧工具簇布局
 * 在全部 5 个 app 中保持一致。
 *
 * 纯服务端组件（无 hooks，无 "use client"）。消费端传入已翻译的字符串和
 * 已渲染的子元素。
 * ========================================================================== */
import type { ReactNode } from "react";
import Link from "next/link";
import { Home } from "lucide-react";
import {
  NavbarBar,
  navLinkClassName,
} from "@goddonebianu/design-system/navbar";

export interface NavbarShellProps {
  /** 桌面端（md+）显示的品牌文本。 */
  brandLabel: string;
  /** 右侧工具簇：语言切换、session 链接、移动菜单。 */
  children: ReactNode;
  /** 可选的主页 href（默认为 "/"）。 */
  brandHref?: string;
}

export function NavbarShell({
  brandLabel,
  children,
  brandHref = "/",
}: NavbarShellProps) {
  return (
    <NavbarBar>
      <Link
        href={brandHref}
        className={`${navLinkClassName} hidden! border-b md:block!`}
      >
        {brandLabel}
      </Link>
      <Link
        href={brandHref}
        className={`${navLinkClassName} block! md:hidden!`}
      >
        <Home size={20} />
      </Link>
      <div className="flex items-center justify-center gap-0.5">{children}</div>
    </NavbarBar>
  );
}
