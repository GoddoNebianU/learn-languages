"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@goddonebianu/design-system/button";
import { PageHeader } from "@/components/ui/PageHeader";
import { authClient } from "@/lib/auth/auth-client";
import { LoginPrompt } from "./LoginPrompt";
import { MyDecksTab } from "./MyDecksTab";
import { ExploreTab } from "./ExploreTab";
import { FavoritesTab } from "./FavoritesTab";

interface DecksClientProps {
  userId: string | null;
}

export function DecksClient({ userId }: DecksClientProps) {
  const dt = useTranslations("decks");

  const [tab, setTab] = useState<"my" | "explore" | "favorites">(userId ? "my" : "explore");
  const { data: session } = authClient.useSession();
  const currentUserId = userId || session?.user?.id;

  return (
    <>
      <PageHeader title={dt("title")} subtitle={dt("subtitle")} />

      {/* Tab bar */}
      <div className="mb-4 flex items-center gap-2">
        <Button
          variant={tab === "my" ? "default" : "secondary"}
          size="sm"
          onClick={() => setTab("my")}
        >
          {dt("myDecks")}
        </Button>
        <Button
          variant={tab === "explore" ? "default" : "secondary"}
          size="sm"
          onClick={() => setTab("explore")}
        >
          {dt("exploreTab")}
        </Button>
        <Button
          variant={tab === "favorites" ? "default" : "secondary"}
          size="sm"
          onClick={() => setTab("favorites")}
        >
          {dt("favoritesTab")}
        </Button>
      </div>

      {/*
        Tabs stay mounted (toggled via `hidden`) so their loaded data persists
        across tab switches, matching the original behavior. The shared
        useDecksTabData hook gates fetching on `tab === expectedTab`, so a tab
        only loads when it first becomes active.
      */}
      <div className={tab === "my" ? "" : "hidden"}>
        {currentUserId ? (
          <MyDecksTab tab={tab} currentUserId={currentUserId} />
        ) : (
          <LoginPrompt tab="my" />
        )}
      </div>

      <div className={tab === "explore" ? "" : "hidden"}>
        <ExploreTab tab={tab} currentUserId={currentUserId ?? null} />
      </div>

      <div className={tab === "favorites" ? "" : "hidden"}>
        {currentUserId ? <FavoritesTab tab={tab} /> : <LoginPrompt tab="favorites" />}
      </div>
    </>
  );
}
