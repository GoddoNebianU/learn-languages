import { NavbarBar, navLinkClassName } from "@goddonebianu/design-system/navbar";
import Link from "next/link";
import { Home, AudioLines, Ear, Wind } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { LanguageSettings } from "./LanguageSettings";
import { MobileMenu } from "./MobileMenu";

export interface NavigationItem {
  label: string;
  href: string;
  icon?: ReactNode;
}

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
    <NavbarBar>
      <Link href="/" className={`${navLinkClassName} hidden! border-b md:block!`}>
        {t("title")}
      </Link>
      <Link href="/" className={`${navLinkClassName} block! md:hidden!`}>
        <Home size={20} />
      </Link>
      <div className="flex items-center justify-center gap-0.5">
        <LanguageSettings />
        <div className="md:hidden!">
          <MobileMenu items={items} />
        </div>
      </div>
    </NavbarBar>
  );
}
