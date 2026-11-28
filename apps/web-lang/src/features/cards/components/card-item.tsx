import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Modal } from "@goddonebianu/design-system/modal";

import { callAction } from "@/lib/api";
import { useAuthToast } from "@/lib/use-auth-toast";
import type { Card, CardType } from "@/features/cards/types";
import { EditCardModal } from "@/features/cards/components/edit-card-modal";

const CARD_TYPE_KEYS: Record<CardType, "wordCard" | "phraseCard" | "sentenceCard"> = {
  WORD: "wordCard",
  PHRASE: "phraseCard",
  SENTENCE: "sentenceCard",
};

interface CardItemProps {
  card: Card;
  isReadOnly: boolean;
  onDel: () => void;
  onUpdated: () => void;
  dragHandle?: ReactNode;
}

export function CardItem({ card, isReadOnly, onDel, onUpdated, dragHandle }: CardItemProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const { t } = useTranslation();
  const { handleError, handleResultMessage } = useAuthToast();

  const frontText = card.word;
  const backText = card.meanings
    .map((meaning) =>
      meaning.partOfSpeech ? `${meaning.partOfSpeech}: ${meaning.definition}` : meaning.definition
    )
    .join("; ");

  const handleDelete = async () => {
    try {
      const result = await callAction("deleteCard", { cardId: card.id });
      if (result.success) {
        toast.success(t("deck_id.cardDeleted"));
        onDel();
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    }
    setShowDeleteConfirm(false);
  };

  const handleToggleHidden = async () => {
    try {
      const result = await callAction("updateCard", { cardId: card.id, hidden: !card.hidden });
      if (result.success) {
        toast.success(card.hidden ? t("deck_id.cardShown") : t("deck_id.cardHidden"));
        onUpdated();
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    }
  };

  return (
    <>
      <div
        className={`group flex items-center border-b border-gray-100 transition-colors hover:bg-gray-50 ${card.hidden ? "opacity-40" : ""}`}
      >
        {!isReadOnly && dragHandle}
        <div className="min-w-0 flex-1">
          <div className="p-4">
            <div className="mb-3 flex items-start justify-between">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <Badge>{t("deck_id.card")}</Badge>
                <Badge variant="info">{t(`deck_id.${CARD_TYPE_KEYS[card.cardType]}`)}</Badge>
              </div>

              <div className="flex items-center gap-1">
                {!isReadOnly && (
                  <>
                    <IconButton
                      onClick={() => void handleToggleHidden()}
                      title={card.hidden ? t("deck_id.show") : t("deck_id.hide")}
                      className="rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    >
                      {card.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                    </IconButton>
                    <IconButton
                      onClick={() => setShowEditModal(true)}
                      title={t("deck_id.edit")}
                      className="rounded-full text-gray-400 hover:bg-blue-50 hover:text-blue-500"
                    >
                      <Pencil size={14} />
                    </IconButton>
                    <IconButton
                      onClick={() => setShowDeleteConfirm(true)}
                      title={t("deck_id.delete")}
                      className="rounded-full text-gray-400 hover:bg-red-50 hover:text-red-500"
                    >
                      <Trash2 size={14} />
                    </IconButton>
                  </>
                )}
              </div>
            </div>
            <div className="flex w-3/4 flex-col gap-1 text-gray-900">
              <div className="overflow-x-auto whitespace-nowrap">{frontText}</div>
              <div className="overflow-x-auto whitespace-nowrap text-gray-500">{backText}</div>
            </div>
          </div>
        </div>
      </div>

      <Modal open={showDeleteConfirm} onClose={() => setShowDeleteConfirm(false)} size="sm">
        <div className="p-4">
          <p className="mb-4 text-gray-700">{t("deck_id.deleteConfirm")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowDeleteConfirm(false)}>
              {t("deck_id.cancel")}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleDelete()}>
              {t("deck_id.delete")}
            </Button>
          </div>
        </div>
      </Modal>

      <EditCardModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        card={card}
        onUpdated={onUpdated}
      />
    </>
  );
}
