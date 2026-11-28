import { Heart } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";

import { EmptyState } from "@goddonebianu/design-system/empty-state";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { VStack } from "@goddonebianu/design-system/stack";

import { CardList } from "@/components/card-list";
import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { favoriteDeckListSchema, type FavoriteDeck } from "@/features/decks/types";
import { useDecksTabData } from "@/features/decks/hooks/use-decks-tab-data";
import { FavoriteCard } from "@/features/decks/components/favorite-card";

interface FavoritesTabProps {
  tab: string;
}

export function FavoritesTab({ tab }: FavoritesTabProps) {
  const { t } = useTranslation();

  const loader = async () => {
    const result = await callAction<unknown>("getUserFavoriteDecks");
    const data = parseActionData(favoriteDeckListSchema, result);
    if (!result.success || !data) return { success: false, message: result.message };
    return { success: true, data };
  };

  const {
    data: favorites,
    loading,
    loaded,
    setData: setFavorites,
  } = useDecksTabData<FavoriteDeck[]>(tab, "favorites", loader);

  const handleRemoveFavorite = (deckId: number) => {
    setFavorites((prev) => (prev ? prev.filter((favorite) => favorite.id !== deckId) : prev));
  };

  return (
    <CardList>
      {loading && !loaded ? (
        <VStack align="center" className="p-8">
          <Skeleton variant="circular" className="h-8 w-8" />
          <p className="text-sm text-gray-500">{t("decks.loading")}</p>
        </VStack>
      ) : !favorites || favorites.length === 0 ? (
        <EmptyState
          icon={<Heart size={24} className="text-gray-400" />}
          title={t("decks.noFavorites")}
        />
      ) : (
        favorites.map((favorite) => (
          <FavoriteCard
            key={favorite.id}
            favorite={favorite}
            onRemoveFavorite={handleRemoveFavorite}
          />
        ))
      )}
    </CardList>
  );
}
