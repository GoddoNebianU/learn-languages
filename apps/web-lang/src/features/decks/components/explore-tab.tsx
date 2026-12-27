import { ArrowUpDown, Layers, Search } from "lucide-react";
import { useState } from "react";
import { t } from "@/lib/i18n";

import { EmptyState } from "@/ui/empty-state";
import { IconButton } from "@/ui/icon-button";
import { Input } from "@/ui/input";
import { Skeleton } from "@/ui/skeleton";
import { HStack } from "@/ui/stack";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { publicDeckListSchema } from "@/features/decks/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PublicDeckCard } from "@/features/decks/components/public-deck-card";

interface ExploreTabProps {
  tab: string;
  currentUserId: string | null;
}

export function ExploreTab({ tab, currentUserId }: ExploreTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [query, setQuery] = useState("");
  const [sortByFavorites, setSortByFavorites] = useState(false);
  const client = useQueryClient();
  const {
    data: decks = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["decks", "public", currentUserId, query],
    enabled: tab === "explore",
    queryFn: async () => {
      const result = await callAction("getPublicDecks", { query });
      const rows = parseActionData(publicDeckListSchema, result);
      if (!rows) throw new Error(result.message);
      return rows;
    },
  });
  function handleSearch() {
    if (query === searchQuery.trim()) void refetch();
    else setQuery(searchQuery.trim());
  }
  function handleUpdateFavorite() {
    void client.invalidateQueries({ queryKey: ["decks"] });
  }
  const sortedPublicDecks = sortByFavorites
    ? [...decks].sort((a, b) => b.favoriteCount - a.favoriteCount)
    : decks;

  if (isLoading) {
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
      {isError ? (
        <p role="alert">{t("common.loadFailed")}</p>
      ) : sortedPublicDecks.length === 0 ? (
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

              onUpdateFavorite={handleUpdateFavorite}
            />
          ))}
        </div>
      )}
    </>
  );
}
