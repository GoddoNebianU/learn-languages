import { NavbarShell } from "@lernu/shared-business/navbar-shell";
import type { NavigationItem } from "@lernu/shared-business/mobile-menu";
import { MobileMenu } from "@lernu/shared-business/mobile-menu";
import { Home, AudioLines, Ear, Wind } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LanguageSettings } from "./LanguageSettings";

// Re-export so existing local imports of NavigationItem still work.
export type { NavigationItem };

export async function Navbar() {
  const t = await getTranslations("navbar");
  const tHome = await getTranslations("home");

  const items: NavigationItem[] = [
    { label: t("home"), href: "/", icon: <Home size={18} /> },
    { label: tHome("pitchEcho"), href: "/pitch-echo", icon: <AudioLines size={18} /> },
    { label: tHome("pitchPractice"), href: "/pitch-practice", icon: <Ear size={18} /> },
    { label: tHome("recorder"), href: "/recorder", icon: <Wind size={18} /> },
  ];

  return (
    <NavbarShell brandLabel={t("title")}>
      <LanguageSettings />
      <div className="md:hidden!">
        <MobileMenu items={items} variant="link" />
      </div>
    </NavbarShell>
  );
}
