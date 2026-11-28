import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";

import { loginRedirectUrl } from "@/lib/config";

interface LoginPromptProps {
  tab: "my" | "explore" | "favorites";
}

export function LoginPrompt({ tab }: LoginPromptProps) {
  const { t } = useTranslation();
  const tabLabel =
    tab === "my"
      ? t("decks.myDecks")
      : tab === "explore"
        ? t("decks.exploreTab")
        : t("decks.favoritesTab");

  return (
    <div className="py-12 text-center">
      <p className="mb-4 text-gray-500">{t("decks.loginRequired", { tab: tabLabel })}</p>
      <Button href={loginRedirectUrl("/decks")} variant="default">
        {t("decks.login")}
      </Button>
    </div>
  );
}
