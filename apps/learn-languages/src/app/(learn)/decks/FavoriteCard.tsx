"use client";

import { Layers, Heart, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { actionToggleDeckFavorite } from "@/modules/deck/deck-favorite-action";
import type { ActionOutputUserFavoriteDeck } from "@/modules/deck/deck-action-dto";
import { useAuthToast } from "@/hooks/useAuthToast";

interface FavoriteCardProps {
  favorite: ActionOutputUserFavoriteDeck;
  onRemoveFavorite: (deckId: number) => void;
}

export function FavoriteCard({ favorite, onRemoveFavorite }: FavoriteCardProps) {
  const router = useRouter();
  const ft = useTranslations("favorites");
  const { handleResultMessage } = useAuthToast();
  const [isRemoving, setIsRemoving] = useState(false);

  const handleRemove = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isRemoving) return;
    setIsRemoving(true);
    const result = await actionToggleDeckFavorite({ deckId: favorite.id });
    if (result.success) onRemoveFavorite(favorite.id);
    else handleResultMessage(result.message);
    setIsRemoving(false);
  };

  return (
    <div
      className="group flex cursor-pointer items-center justify-between border-b border-gray-200 px-5 py-4 transition-colors last:border-b-0 hover:bg-gray-50"
      onClick={() => router.push(`/explore/${favorite.id}`)}
    >
      <div className="flex flex-1 items-center gap-4">
        <div className="shrink-0 text-primary-500">
          <Layers size={24} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-gray-900">{favorite.name}</h3>
          <p className="mt-0.5 text-sm text-gray-500">
            {ft("folderInfo", {
              userName: favorite.userName ?? favorite.userUsername ?? ft("unknownUser"),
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
