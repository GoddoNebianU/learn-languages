"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@goddonebianu/design-system/button";
import { useTranslations } from "next-intl";
import { loginRedirectUrl } from "@/lib/auth-redirect";

export function LoginPrompt({ tab }: { tab: string }) {
  const t = useTranslations("decks");
  const pathname = usePathname();
  const tabLabel =
    tab === "my"
      ? t("myDecks")
      : tab === "explore"
        ? t("exploreTab")
        : tab === "favorites"
          ? t("favoritesTab")
          : tab;
  return (
    <div className="py-12 text-center">
      <p className="mb-4 text-gray-500">{t("loginRequired", { tab: tabLabel })}</p>
      <Link href={loginRedirectUrl(pathname)}>
        <Button variant="default">{t("login")}</Button>
      </Link>
    </div>
  );
}
