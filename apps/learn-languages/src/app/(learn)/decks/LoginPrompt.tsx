"use client";

import Link from "next/link";
import { Button } from "@/design-system/button";
import { useTranslations } from "next-intl";

export function LoginPrompt({ tab }: { tab: string }) {
  const t = useTranslations("decks");
  return (
    <div className="py-12 text-center">
      <p className="mb-4 text-gray-500">{t("loginRequired", { tab })}</p>
      <Link href={`/login?redirect=/decks`}>
        <Button variant="primary">{t("login")}</Button>
      </Link>
    </div>
  );
}
