/* ==========================================================================
 * navbar-shell.tsx — presentational navbar wrapper
 *
 * Composes NavbarBar (design-system) + brand link + right cluster slot.
 * Per-app server data fetching (auth session, translations, capability)
 * stays in each app's Navbar server component. This shell provides the
 * visual structure so the brand treatment and right-cluster layout are
 * identical across all 5 apps.
 *
 * Pure server component (no hooks, no "use client"). The consumer passes
 * already-translated strings and rendered children.
 * ========================================================================== */
import type { ReactNode } from "react";
import Link from "next/link";
import { Home } from "lucide-react";
import {
  NavbarBar,
  navLinkClassName,
} from "@goddonebianu/design-system/navbar";

export interface NavbarShellProps {
  /** Brand text shown on desktop (md+). */
  brandLabel: string;
  /** Right-side cluster: language switcher, session links, mobile menu. */
  children: ReactNode;
  /** Optional home href (defaults to "/"). */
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
