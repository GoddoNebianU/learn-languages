import { ArrowUpDown, Layers, Search } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { EmptyState } from "@goddonebianu/design-system/empty-state";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { HStack } from "@goddonebianu/design-system/stack";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import {
  favoritesMapSchema,
  publicDeckListSchema,
  type FavoriteState,
  type PublicDeck,
} from "@/features/decks/types";
import { useDecksTabData } from "@/features/decks/hooks/use-decks-tab-data";
import { PublicDeckCard } from "@/features/decks/components/public-deck-card";

interface ExploreData {
  decks: PublicDeck[];
  favoritesMap: Record<string, FavoriteState>;
}

interface ExploreTabProps {
  tab: string;
  currentUserId: string | null;
}

export function ExploreTab({ tab, currentUserId }: ExploreTabProps) {
  const { t } = useTranslation();

  const loader = async (): Promise<{ success: boolean; data?: ExploreData; message?: string }> => {
    try {
      const result = await callAction<unknown>("getPublicDecks", {});
      const decks = parseActionData(publicDeckListSchema, result);
      if (!result.success || !decks) {
        return { success: false, message: result.message };
      }

      let favoritesMap: Record<string, FavoriteState> = {};
      if (currentUserId && decks.length > 0) {
        try {
          const favoriteResult = await callAction<unknown>("checkDeckFavorites", {
            deckIds: decks.map((deck) => deck.id),
          });
          const parsed = parseActionData(favoritesMapSchema, favoriteResult);
          if (parsed) favoritesMap = parsed;
        } catch {
          favoritesMap = {};
        }
      }
      return { success: true, data: { decks, favoritesMap } };
    } catch {
      return { success: false };
    }
  };

  const { data, loading, loaded, setData, reload } = useDecksTabData<ExploreData>(
    tab,
    "explore",
    loader
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [sortByFavorites, setSortByFavorites] = useState(false);

  const decks = data?.decks ?? [];
  const favoritesMap = data?.favoritesMap ?? {};

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      reload();
      return;
    }
    try {
      const result = await callAction<unknown>("searchPublicDecks", { query: searchQuery.trim() });
      const searched = parseActionData(publicDeckListSchema, result);
      if (result.success && searched) {
        setData((prev) => ({ decks: searched, favoritesMap: prev?.favoritesMap ?? {} }));
      }
    } catch {
      setData((prev) => prev);
    }
  };

  const handleUpdateFavorite = (deckId: number, isFavorited: boolean, favoriteCount: number) => {
    setData((prev) =>
      prev
        ? {
            decks: prev.decks.map((deck) =>
              deck.id === deckId ? { ...deck, favoriteCount } : deck
            ),
            favoritesMap: { ...prev.favoritesMap, [deckId]: { isFavorited, favoriteCount } },
          }
        : prev
    );
  };

  const sortedPublicDecks = sortByFavorites
    ? [...decks].sort((a, b) => b.favoriteCount - a.favoriteCount)
    : decks;

  if (loading && !loaded) {
    return (
      <div className="p-8 text-center">
        <Skeleton variant="circular" className="mx-auto mb-3 h-8 w-8" />
        <p className="text-sm text-gray-500">{t("decks.loading")}</p>
      </div>
    );
  }

  return (
    <>
      <HStack align="center" gap={2} className="mb-4">
        <Input
          variant="bordered"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void handleSearch();
          }}
          placeholder={t("decks.searchPlaceholder")}
          leftIcon={<Search size={18} />}
          containerClassName="flex-1"
        />
        <IconButton
          onClick={() => setSortByFavorites((previous) => !previous)}
          title={sortByFavorites ? t("decks.sortByFavoritesActive") : t("decks.sortByFavorites")}
          className={`rounded-full ${sortByFavorites ? "bg-primary-100 text-primary-600 hover:bg-primary-200" : ""}`}
        >
          <ArrowUpDown size={18} />
        </IconButton>
        <IconButton className="rounded-full" onClick={() => void handleSearch()}>
          <Search size={18} />
        </IconButton>
      </HStack>
      {sortedPublicDecks.length === 0 ? (
        <EmptyState
          icon={<Layers size={24} className="text-gray-400" />}
          title={t("decks.noDecks")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sortedPublicDecks.map((deck) => (
            <PublicDeckCard
              key={deck.id}
              deck={deck}
              currentUserId={currentUserId ?? undefined}
              favoriteState={favoritesMap[deck.id]}
              onUpdateFavorite={handleUpdateFavorite}
            />
          ))}
        </div>
      )}
    </>
  );
}
