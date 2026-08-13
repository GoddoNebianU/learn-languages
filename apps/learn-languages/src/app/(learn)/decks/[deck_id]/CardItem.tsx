import { Trash2, Pencil, GripVertical, EyeOff, Eye } from "lucide-react";
import { useState } from "react";
import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Modal } from "@goddonebianu/design-system/modal";
import { Badge } from "@goddonebianu/design-system/badge";
import { useTranslations } from "next-intl";
import { useAuthToast } from "@/hooks/useAuthToast";
import type { ActionOutputCard, CardType } from "@/modules/card/card-action-dto";
import { toast } from "sonner";
import { actionDeleteCard, actionUpdateCard } from "@/modules/card/card-action";
import { EditCardModal } from "./EditCardModal";

interface CardItemProps {
  card: ActionOutputCard;
  isReadOnly: boolean;
  onDel: () => void;
  onUpdated: () => void;
  dragHandleProps?: {
    attributes?: React.HTMLAttributes<HTMLElement>;
    listeners?: React.HTMLAttributes<HTMLElement>;
    ref?: (node: HTMLElement | null) => void;
  };
}

const CARD_TYPE_KEYS: Record<CardType, "wordCard" | "phraseCard" | "sentenceCard"> = {
  WORD: "wordCard",
  PHRASE: "phraseCard",
  SENTENCE: "sentenceCard",
};

export function CardItem({ card, isReadOnly, onDel, onUpdated, dragHandleProps }: CardItemProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const t = useTranslations("deck_id");
  const tCommon = useTranslations("common");
  const { handleError, handleResultMessage } = useAuthToast();

  const frontText = card.word;
  const backText = card.meanings
    .map((m) => (m.partOfSpeech ? `${m.partOfSpeech}: ${m.definition}` : m.definition))
    .join("; ");

  const handleDelete = async () => {
    try {
      const result = await actionDeleteCard({ cardId: card.id });
      if (result.success) {
        toast.success(t("cardDeleted"));
        onDel();
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, tCommon("unknownError"));
    }
    setShowDeleteConfirm(false);
  };

  const handleToggleHidden = async () => {
    try {
      const result = await actionUpdateCard({ cardId: card.id, hidden: !card.hidden });
      if (result.success) {
        toast.success(card.hidden ? t("cardShown") : t("cardHidden"));
        onUpdated();
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, tCommon("unknownError"));
    }
  };

  return (
    <>
      <div
        className={`group flex items-center border-b border-gray-100 transition-colors hover:bg-gray-50 ${card.hidden ? "opacity-40" : ""}`}
      >
        {!isReadOnly && dragHandleProps && (
          <div
            ref={dragHandleProps.ref as React.Ref<HTMLDivElement>}
            className="cursor-grab px-2 text-gray-300 hover:text-gray-500 active:cursor-grabbing"
            // eslint-disable-next-line react-hooks/refs -- dnd-kit drag handle attribute spread
            {...(dragHandleProps.attributes || {})}
            // eslint-disable-next-line react-hooks/refs -- dnd-kit drag listener spread
            {...(dragHandleProps.listeners || {})}
          >
            <GripVertical size={16} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="p-4">
            <div className="mb-3 flex items-start justify-between">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <Badge>{t("card")}</Badge>
                <Badge variant="info">{t(CARD_TYPE_KEYS[card.cardType])}</Badge>
              </div>

              <div className="flex items-center gap-1">
                {!isReadOnly && (
                  <>
                    <IconButton
                      onClick={handleToggleHidden}
                      title={card.hidden ? t("show") : t("hide")}
                      className="rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    >
                      {card.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                    </IconButton>
                    <IconButton
                      onClick={() => setShowEditModal(true)}
                      title={t("edit")}
                      className="rounded-full text-gray-400 hover:bg-blue-50 hover:text-blue-500"
                    >
                      <Pencil size={14} />
                    </IconButton>
                    <IconButton
                      onClick={() => setShowDeleteConfirm(true)}
                      title={t("delete")}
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
          <p className="mb-4 text-gray-700">{t("deleteConfirm")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowDeleteConfirm(false)}>
              {t("cancel")}
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDelete}>
              {t("delete")}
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
