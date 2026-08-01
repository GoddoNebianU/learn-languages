"use client";
/* ==========================================================================
 * mobile-menu.tsx — mobile dropdown menu shared across lernu.cc apps
 *
 * Two rendering variants (the only structural axis along which the apps'
 * original MobileMenu differed):
 *   - "link"   : next/link. Host apps (learn-everything, learn-music) whose
 *                items point to local routes.
 *   - "anchor" : raw <a>. Auth consumers (learn-languages, learn-together)
 *                whose "/login" marker resolves to a cross-origin host URL
 *                (https://lernu.cc/login?redirect=...) — next/link renders
 *                external <a> anyway, but the anchor variant makes the
 *                intent explicit and avoids prefetching the host origin.
 *
 * resolveHref is an optional callback for auth-redirect resolution: the auth
 * consumer passes its loginRedirectUrl(pathname) so the "/login" marker
 * becomes an absolute host URL. Host apps leave it undefined (items already
 * carry final local routes).
 *
 * Reads aria-label via useTranslations("shared.MobileMenu").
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

/** A single navigation entry rendered inside the mobile dropdown. */
export interface NavigationItem {
  label: string;
  href: string;
  icon?: ReactNode;
  external?: boolean;
}

export interface MobileMenuProps {
  items: NavigationItem[];
  /** "link" → next/link (local routes); "anchor" → <a> (cross-origin). */
  variant: "link" | "anchor";
  /** Optional href resolver (e.g. auth consumer's loginRedirectUrl). */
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
