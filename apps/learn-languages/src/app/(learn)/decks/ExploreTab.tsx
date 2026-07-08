"use client";

import { useCallback, useState } from "react";
import { ArrowUpDown, Layers, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { IconButton } from "@/design-system/icon-button";
import { Input } from "@/design-system/input";
import { Skeleton } from "@/design-system/skeleton";
import { HStack } from "@/design-system/stack";
import { actionGetPublicDecks, actionSearchPublicDecks } from "@/modules/deck/deck-action";
import { actionCheckDeckFavorites } from "@/modules/deck/deck-favorite-action";
import type { ActionOutputPublicDeck } from "@/modules/deck/deck-action-dto";
import { PublicDeckCard, type FavoriteState } from "./PublicDeckCard";
import { useDecksTabData } from "./useDecksTabData";

interface ExploreData {
  decks: ActionOutputPublicDeck[];
  favoritesMap: Record<number, FavoriteState>;
}

interface ExploreTabProps {
  tab: string;
  currentUserId: string | null;
}

export function ExploreTab({ tab, currentUserId }: ExploreTabProps) {
  const dt = useTranslations("decks");

  const loader = useCallback(async () => {
    const result = await actionGetPublicDecks();
    if (!result.success || !result.data) {
      return { success: false, message: result.message };
    }
    const decks = result.data;
    let favoritesMap: Record<number, FavoriteState> = {};
    if (currentUserId && decks.length > 0) {
      try {
        const r = await actionCheckDeckFavorites({ deckIds: decks.map((d) => d.id) });
        if (r.success && r.data) {
          favoritesMap = r.data;
        }
      } catch (error) {
        // Non-critical: the favorite indicator simply won't show; don't surface to user.
        console.warn("Failed to check deck favorites", error);
      }
    }
    return { success: true, data: { decks, favoritesMap } };
  }, [currentUserId]);

  const {
    data,
    loading: exploreLoading,
    loaded: exploreLoaded,
    setData,
    reload,
  } = useDecksTabData<ExploreData>(tab, "explore", loader);

  const [searchQuery, setSearchQuery] = useState("");
  const [sortByFavorites, setSortByFavorites] = useState(false);

  const decks = data?.decks ?? [];
  const favoritesMap = data?.favoritesMap ?? {};

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      reload();
      return;
    }
    const result = await actionSearchPublicDecks({ query: searchQuery.trim() });
    if (result.success && result.data) {
      const searched = result.data;
      setData((prev) => ({ decks: searched, favoritesMap: prev?.favoritesMap ?? {} }));
    }
  };

  const handleUpdateFavorite = (deckId: number, isFavorited: boolean, favoriteCount: number) => {
    setData((prev) =>
      prev
        ? {
            decks: prev.decks.map((d) => (d.id === deckId ? { ...d, favoriteCount } : d)),
            favoritesMap: { ...prev.favoritesMap, [deckId]: { isFavorited, favoriteCount } },
          }
        : prev,
    );
  };

  const sortedPublicDecks = sortByFavorites
    ? [...decks].sort((a, b) => b.favoriteCount - a.favoriteCount)
    : decks;

  if (exploreLoading && !exploreLoaded) {
    return (
      <div className="p-8 text-center">
        <Skeleton variant="circular" className="mx-auto mb-3 h-8 w-8" />
        <p className="text-sm text-gray-500">{dt("loading")}</p>
      </div>
    );
  }

  return (
    <>
      <HStack align="center" gap={2} className="mb-4">
        <Input
          variant="bordered"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder={dt("searchPlaceholder")}
          leftIcon={<Search size={18} />}
          containerClassName="flex-1"
        />
        <IconButton
          onClick={() => setSortByFavorites((p) => !p)}
          title={sortByFavorites ? dt("sortByFavoritesActive") : dt("sortByFavorites")}
          className={`rounded-full ${sortByFavorites ? "bg-primary-100 text-primary-600 hover:bg-primary-200" : ""}`}
        >
          <ArrowUpDown size={18} />
        </IconButton>
        <IconButton className="rounded-full" onClick={handleSearch}>
          <Search size={18} />
        </IconButton>
      </HStack>
      {sortedPublicDecks.length === 0 ? (
        <div className="py-8 text-center text-gray-400">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
            <Layers size={24} className="text-gray-400" />
          </div>
          <p className="text-sm">{dt("noDecks")}</p>
        </div>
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
