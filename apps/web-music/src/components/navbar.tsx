import { Link } from "@tanstack/react-router";
import { AudioLines, Ear, Home, Menu, Music4, Wind } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";

import { cn } from "@goddonebianu/design-system/cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@goddonebianu/design-system/dropdown-menu";
import {
  NavbarBar,
  navbarIconButtonClassName,
  navLinkClassName,
} from "@goddonebianu/design-system/navbar";

import { LanguageSwitcher } from "@/components/language-switcher";

type NavTo =
  "/" | "/pitch-echo" | "/pitch-practice" | "/recorder" | "/tin-whistle";

interface NavItem {
  to: NavTo;
  labelKey: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", labelKey: "navbar.home", icon: Home },
  { to: "/pitch-echo", labelKey: "home.pitchEcho", icon: AudioLines },
  { to: "/pitch-practice", labelKey: "home.pitchPractice", icon: Ear },
  { to: "/recorder", labelKey: "home.recorder", icon: Wind },
  { to: "/tin-whistle", labelKey: "home.tinWhistle", icon: Music4 },
];

export function Navbar() {
  const { t } = useTranslation();

  return (
    <NavbarBar>
      <Link
        to="/"
        className={cn(navLinkClassName, "hidden! border-b md:block!")}
      >
        {t("navbar.title")}
      </Link>
      <Link
        to="/"
        className={cn(navLinkClassName, "block! md:hidden!")}
        aria-label={t("navbar.home")}
      >
        <Home size={20} />
      </Link>
      <div className="flex items-center justify-center gap-0.5">
        <LanguageSwitcher />
        <div className="md:hidden!">
          <MobileMenu />
        </div>
      </div>
    </NavbarBar>
  );
}

function MobileMenu() {
  const { t } = useTranslation();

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
        {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
          <DropdownMenuItem key={to} asChild>
            <Link to={to}>
              <span className="shrink-0">
                <Icon size={18} />
              </span>
              <span>{t(labelKey)}</span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
