"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/design-system/button";
import { useTranslations } from "next-intl";

export function LoginPrompt({ tab }: { tab: string }) {
  const t = useTranslations("decks");
  const pathname = usePathname();
  return (
    <div className="py-12 text-center">
      <p className="mb-4 text-gray-500">{t("loginRequired", { tab })}</p>
      <Link href={`/login?redirect=${encodeURIComponent(pathname)}`}>
        <Button variant="primary">{t("login")}</Button>
      </Link>
    </div>
  );
}
