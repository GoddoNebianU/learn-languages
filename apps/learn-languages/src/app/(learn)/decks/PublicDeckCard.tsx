"use client";

import { Layers, Heart } from "lucide-react";
import { Card } from "@goddonebianu/design-system/card";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { actionToggleDeckFavorite } from "@/modules/deck/deck-favorite-action";
import type { ActionOutputPublicDeck } from "@/modules/deck/deck-action-dto";
import { useAuthToast } from "@/hooks/useAuthToast";

export type FavoriteState = { isFavorited: boolean; favoriteCount: number };

interface PublicDeckCardProps {
  deck: ActionOutputPublicDeck;
  currentUserId?: string;
  favoriteState?: FavoriteState;
  onUpdateFavorite: (deckId: number, isFavorited: boolean, favoriteCount: number) => void;
}

export function PublicDeckCard({
  deck,
  currentUserId,
  favoriteState,
  onUpdateFavorite,
}: PublicDeckCardProps) {
  const router = useRouter();
  const et = useTranslations("explore");
  const { handleResultMessage } = useAuthToast();
  const isFavorited = favoriteState?.isFavorited ?? false;
  const favoriteCount = favoriteState?.favoriteCount ?? deck.favoriteCount;

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUserId) {
      toast.error(et("pleaseLogin"));
      return;
    }
    const result = await actionToggleDeckFavorite({ deckId: deck.id });
    if (result.success && result.data) {
      onUpdateFavorite(deck.id, result.data.isFavorited, result.data.favoriteCount);
    } else {
      handleResultMessage(result.message);
    }
  };

  return (
    <Card
      variant="bordered"
      padding="md"
      clickable
      className="group overflow-hidden hover:border-primary-300"
      onClick={() => router.push(`/explore/${deck.id}`)}
    >
      <div className="mb-2 flex items-start justify-between sm:mb-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-500 sm:h-10 sm:w-10">
          <Layers size={18} />
        </div>
        <IconButton
          className="rounded-full"
          onClick={handleToggleFavorite}
          title={isFavorited ? et("unfavorite") : et("favorite")}
        >
          <Heart size={16} className={isFavorited ? "fill-red-500 text-red-500" : ""} />
        </IconButton>
      </div>
      <h3 className="mb-1 truncate text-sm font-semibold text-gray-900 sm:mb-2 sm:text-base">
        {deck.name}
      </h3>
      <p className="mb-2 line-clamp-2 text-xs text-gray-500 sm:mb-3 sm:text-sm">
        {et("deckInfo", {
          userName: deck.userName ?? deck.userUsername ?? et("unknownUser"),
          cardCount: deck.cardCount ?? 0,
        })}
      </p>
      <div className="flex items-center gap-1 text-xs text-gray-400 sm:text-sm">
        <Heart size={12} />
        <span>{favoriteCount}</span>
      </div>
    </Card>
  );
}
