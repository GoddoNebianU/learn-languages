import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { PageHeader } from "@goddonebianu/design-system/page-header";

import { SignInPrompt } from "@/components/sign-in-prompt";
import { MyDecksTab } from "@/features/decks/components/my-decks-tab";
import { ExploreTab } from "@/features/decks/components/explore-tab";
import { FavoritesTab } from "@/features/decks/components/favorites-tab";

type DecksTab = "my" | "explore" | "favorites";

interface DecksClientProps {
  userId: string | null;
}

export function DecksClient({ userId }: DecksClientProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<DecksTab>(userId ? "my" : "explore");

  return (
    <>
      <PageHeader title={t("decks.title")} subtitle={t("decks.subtitle")} />

      <div className="mb-4 flex items-center gap-2">
        <Button
          variant={tab === "my" ? "default" : "secondary"}
          size="sm"
          onClick={() => setTab("my")}
        >
          {t("decks.myDecks")}
        </Button>
        <Button
          variant={tab === "explore" ? "default" : "secondary"}
          size="sm"
          onClick={() => setTab("explore")}
        >
          {t("decks.exploreTab")}
        </Button>
        <Button
          variant={tab === "favorites" ? "default" : "secondary"}
          size="sm"
          onClick={() => setTab("favorites")}
        >
          {t("decks.favoritesTab")}
        </Button>
      </div>

      {/* Tabs stay mounted so their loaded data survives tab switches. */}
      <div className={tab === "my" ? "" : "hidden"}>
        {userId ? (
          <MyDecksTab tab={tab} currentUserId={userId} />
        ) : (
          <SignInPrompt
            message={t("decks.loginRequired", { tab: t("decks.myDecks") })}
            label={t("decks.login")}
            redirectPath="/decks"
          />
        )}
      </div>

      <div className={tab === "explore" ? "" : "hidden"}>
        <ExploreTab tab={tab} currentUserId={userId} />
      </div>

      <div className={tab === "favorites" ? "" : "hidden"}>
        {userId ? (
          <FavoritesTab tab={tab} />
        ) : (
          <SignInPrompt
            message={t("decks.loginRequired", { tab: t("decks.favoritesTab") })}
            label={t("decks.login")}
            redirectPath="/decks"
          />
        )}
      </div>
    </>
  );
}
