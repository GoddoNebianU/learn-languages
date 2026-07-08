"use client";

import { useCallback } from "react";
import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/design-system/skeleton";
import { VStack } from "@/design-system/stack";
import { CardList } from "@/components/ui/CardList";
import { actionGetUserFavoriteDecks } from "@/modules/deck/deck-favorite-action";
import type { ActionOutputUserFavoriteDeck } from "@/modules/deck/deck-action-dto";
import { FavoriteCard } from "./FavoriteCard";
import { useDecksTabData } from "./useDecksTabData";

interface FavoritesTabProps {
  tab: string;
}

export function FavoritesTab({ tab }: FavoritesTabProps) {
  const dt = useTranslations("decks");

  const loader = useCallback(() => actionGetUserFavoriteDecks(), []);

  const {
    data: favorites,
    loading: favLoading,
    loaded: favLoaded,
    setData: setFavorites,
  } = useDecksTabData<ActionOutputUserFavoriteDeck[]>(tab, "favorites", loader);

  const handleRemoveFavorite = (deckId: number) => {
    setFavorites((prev) => (prev ? prev.filter((f) => f.id !== deckId) : prev));
  };

  return (
    <CardList>
      {favLoading && !favLoaded ? (
        <VStack align="center" className="p-8">
          <Skeleton variant="circular" className="h-8 w-8" />
          <p className="text-sm text-gray-500">{dt("loading")}</p>
        </VStack>
      ) : !favorites || favorites.length === 0 ? (
        <div className="py-8 text-center text-gray-400">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
            <Heart size={24} className="text-gray-400" />
          </div>
          <p className="text-sm">{dt("noFavorites")}</p>
        </div>
      ) : (
        favorites.map((fav) => (
          <FavoriteCard key={fav.id} favorite={fav} onRemoveFavorite={handleRemoveFavorite} />
        ))
      )}
    </CardList>
  );
}
