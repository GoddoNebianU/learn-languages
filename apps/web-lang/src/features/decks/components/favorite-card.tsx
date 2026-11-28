import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Heart, Layers } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { useAuthToast } from "@/lib/use-auth-toast";
import { callAction } from "@/lib/api";
import type { FavoriteDeck } from "@/features/decks/types";

interface FavoriteCardProps {
  favorite: FavoriteDeck;
  onRemoveFavorite: (deckId: number) => void;
}

export function FavoriteCard({ favorite, onRemoveFavorite }: FavoriteCardProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { handleError, handleResultMessage } = useAuthToast();
  const [isRemoving, setIsRemoving] = useState(false);

  const handleRemove = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (isRemoving) return;
    setIsRemoving(true);
    try {
      const result = await callAction("toggleDeckFavorite", { deckId: favorite.id });
      if (result.success) onRemoveFavorite(favorite.id);
      else handleResultMessage(result.message);
    } catch (error) {
      handleError(error, t("common.unknownError"));
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <div
      className="group flex cursor-pointer items-center justify-between border-b border-gray-200 px-5 py-4 transition-colors last:border-b-0 hover:bg-gray-50"
      onClick={() => {
        navigate({ to: "/decks/$deckId", params: { deckId: String(favorite.id) } });
      }}
    >
      <div className="flex flex-1 items-center gap-4">
        <div className="shrink-0 text-primary-500">
          <Layers size={24} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-gray-900">{favorite.name}</h3>
          <p className="mt-0.5 text-sm text-gray-500">
            {t("favorites.folderInfo", {
              userName: favorite.userName ?? favorite.userUsername ?? t("favorites.unknownUser"),
              totalPairs: favorite.cardCount ?? 0,
            })}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Heart
          size={18}
          className="cursor-pointer fill-red-500 text-red-500 transition-transform hover:scale-110"
          onClick={handleRemove}
        />
        <ChevronRight size={20} className="text-gray-400" />
      </div>
    </div>
  );
}
