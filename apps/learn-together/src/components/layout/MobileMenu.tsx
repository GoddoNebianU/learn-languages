"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@goddonebianu/design-system/dropdown-menu";
import { navbarIconButtonClassName } from "@goddonebianu/design-system/navbar";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import type { NavigationItem } from "./Navbar";

interface MobileMenuProps {
  items: NavigationItem[];
}

export function MobileMenu({ items }: MobileMenuProps) {
  const pathname = usePathname();
  const t = useTranslations("common");

  // learn-together has no local /login route — auth lives on the lernu.cc host.
  // Navbar is a server component with no pathname, so the host login URL is
  // resolved here in the client where usePathname is available.
  const resolveHref = (href: string) => (href === "/login" ? loginRedirectUrl(pathname) : href);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={navbarIconButtonClassName} aria-label={t("openMenu")}>
          <Menu size={24} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {items.map((item, index) => (
          <DropdownMenuItem key={index} asChild>
            <a
              href={resolveHref(item.href)}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
            >
              {item.icon && <span className="shrink-0">{item.icon}</span>}
              <span>{item.label}</span>
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
