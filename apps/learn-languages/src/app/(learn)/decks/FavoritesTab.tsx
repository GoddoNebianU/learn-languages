"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { VStack } from "@goddonebianu/design-system/stack";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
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

  const loader = () => actionGetUserFavoriteDecks();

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
        <EmptyState
          icon={<Heart size={24} className="text-gray-400" />}
          title={dt("noFavorites")}
        />
      ) : (
        favorites.map((fav) => (
          <FavoriteCard key={fav.id} favorite={fav} onRemoveFavorite={handleRemoveFavorite} />
        ))
      )}
    </CardList>
  );
}
