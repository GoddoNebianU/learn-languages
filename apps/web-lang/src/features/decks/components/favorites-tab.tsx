import { Heart } from "lucide-react";
import { t } from "@/lib/i18n";

import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";
import { VStack } from "@/ui/stack";

import { CardList } from "@/components/card-list";
import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { favoriteDeckListSchema } from "@/features/decks/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FavoriteCard } from "@/features/decks/components/favorite-card";

interface FavoritesTabProps {
  tab: string;
  userId: string;
}

export function FavoritesTab({ tab, userId }: FavoritesTabProps) {
  const client = useQueryClient();
  const {
    data: favorites,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["decks", "favorites", userId],
    enabled: tab === "favorites",
    queryFn: async () => {
      const result = await callAction("getUserFavoriteDecks");
      const data = parseActionData(favoriteDeckListSchema, result);
      if (!data) throw new Error(result.message);
      return data;
    },
  });
  function handleRemoveFavorite() {
    void client.invalidateQueries({ queryKey: ["decks"] });
  }
  if (isError) return <p role="alert">{t("common.loadFailed")}</p>;
  return (
    <CardList>
      {isLoading ? (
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
