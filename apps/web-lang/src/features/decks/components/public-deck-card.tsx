import { useNavigate } from "@tanstack/react-router";
import { Heart, Layers } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Card } from "@goddonebianu/design-system/card";
import { IconButton } from "@goddonebianu/design-system/icon-button";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { useAuthToast } from "@/lib/use-auth-toast";
import { favoriteStateSchema, type FavoriteState, type PublicDeck } from "@/features/decks/types";

interface PublicDeckCardProps {
  deck: PublicDeck;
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
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { handleError, handleResultMessage } = useAuthToast();
  const isFavorited = favoriteState?.isFavorited ?? false;
  const favoriteCount = favoriteState?.favoriteCount ?? deck.favoriteCount;

  const handleToggleFavorite = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!currentUserId) {
      toast.error(t("explore.pleaseLogin"));
      return;
    }
    try {
      const result = await callAction<unknown>("toggleDeckFavorite", { deckId: deck.id });
      const data = parseActionData(favoriteStateSchema, result);
      if (result.success && data) {
        onUpdateFavorite(deck.id, data.isFavorited, data.favoriteCount);
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    }
  };

  return (
    <Card
      variant="bordered"
      padding="md"
      clickable
      className="group overflow-hidden hover:border-primary-300"
      onClick={() => {
        navigate({ to: "/decks/$deckId", params: { deckId: String(deck.id) } });
      }}
    >
      <div className="mb-2 flex items-start justify-between sm:mb-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-500 sm:h-10 sm:w-10">
          <Layers size={18} />
        </div>
        <IconButton
          className="rounded-full"
          onClick={handleToggleFavorite}
          title={isFavorited ? t("explore.unfavorite") : t("explore.favorite")}
        >
          <Heart size={16} className={isFavorited ? "fill-red-500 text-red-500" : ""} />
        </IconButton>
      </div>
      <h3 className="mb-1 truncate text-sm font-semibold text-gray-900 sm:mb-2 sm:text-base">
        {deck.name}
      </h3>
      <p className="mb-2 line-clamp-2 text-xs text-gray-500 sm:mb-3 sm:text-sm">
        {t("explore.deckInfo", {
          userName: deck.userName ?? deck.userUsername ?? t("explore.unknownUser"),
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
