import { useNavigate } from "@tanstack/react-router";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRight, Globe, GripVertical, Layers, Lock, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Modal } from "@goddonebianu/design-system/modal";

import { callAction } from "@/lib/api";
import { useAuthToast } from "@/lib/use-auth-toast";
import type { Deck } from "@/features/decks/types";

interface DeckCardProps {
  deck: Deck;
  onUpdateDeck: (deckId: number, updates: Partial<Deck>) => void;
  onDeleteDeck: (deckId: number) => void;
}

export function SortableDeckCard(props: DeckCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.deck.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <div className="flex items-center">
        <div
          className="cursor-grab px-2 text-gray-300 hover:text-gray-500 active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={18} />
        </div>
        <div className="flex-1">
          <DeckCard {...props} />
        </div>
      </div>
    </div>
  );
}

export function DeckCard({ deck, onUpdateDeck, onDeleteDeck }: DeckCardProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { handleError, handleResultMessage } = useAuthToast();
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmValue, setDeleteConfirmValue] = useState("");

  const handleToggleVisibility = async (event: React.MouseEvent) => {
    event.stopPropagation();
    const newVisibility = deck.visibility === "PUBLIC" ? "PRIVATE" : "PUBLIC";
    try {
      const result = await callAction("updateDeck", {
        deckId: deck.id,
        visibility: newVisibility,
      });
      if (result.success) {
        onUpdateDeck(deck.id, { visibility: newVisibility });
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    }
  };

  const handleRenameConfirm = async () => {
    try {
      if (renameValue.trim().length > 0) {
        const result = await callAction("updateDeck", {
          deckId: deck.id,
          name: renameValue.trim(),
        });
        if (result.success) {
          onUpdateDeck(deck.id, { name: renameValue.trim() });
        } else {
          handleResultMessage(result.message);
        }
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    }
    setShowRenameModal(false);
    setRenameValue("");
  };

  const handleDeleteConfirm = async () => {
    try {
      if (deleteConfirmValue === deck.name) {
        const result = await callAction("deleteDeck", { deckId: deck.id });
        if (result.success) {
          onDeleteDeck(deck.id);
        } else {
          handleResultMessage(result.message);
        }
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    }
    setShowDeleteModal(false);
    setDeleteConfirmValue("");
  };

  return (
    <>
      <div
        className="group flex cursor-pointer flex-col gap-2 border-b border-gray-200 px-5 py-4 transition-colors last:border-b-0 hover:bg-gray-50"
        onClick={() => {
          navigate({ to: "/decks/$deckId", params: { deckId: String(deck.id) } });
        }}
      >
        <div className="flex items-center gap-4">
          <div className="shrink-0 text-primary-500">
            <Layers size={24} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="min-w-0 overflow-x-auto font-semibold whitespace-nowrap text-gray-900">
                {deck.name}
              </h3>
              <span className="flex shrink-0 items-center gap-1 text-xs text-gray-400">
                {deck.visibility === "PUBLIC" ? <Globe size={12} /> : <Lock size={12} />}
                {deck.visibility === "PUBLIC" ? t("decks.public") : t("decks.private")}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-gray-500">
              {t("decks.deckInfo", {
                id: deck.id,
                name: deck.name,
                totalCards: deck.cardCount ?? 0,
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-1">
          <IconButton
            className="rounded-full"
            onClick={handleToggleVisibility}
            title={deck.visibility === "PUBLIC" ? t("decks.setPrivate") : t("decks.setPublic")}
          >
            {deck.visibility === "PUBLIC" ? <Lock size={18} /> : <Globe size={18} />}
          </IconButton>
          <IconButton
            className="rounded-full"
            onClick={(event) => {
              event.stopPropagation();
              setShowRenameModal(true);
            }}
          >
            <Pencil size={18} />
          </IconButton>
          <IconButton
            onClick={(event) => {
              event.stopPropagation();
              setShowDeleteModal(true);
            }}
            className="rounded-full hover:bg-red-50 hover:text-red-500"
          >
            <Trash2 size={18} />
          </IconButton>
          <ChevronRight size={20} className="text-gray-400" />
        </div>
      </div>

      <Modal open={showRenameModal} onClose={() => setShowRenameModal(false)}>
        <div className="p-6">
          <h2 className="mb-4 text-xl font-bold">{t("decks.renameDeck")}</h2>
          <div className="space-y-4">
            <p className="text-gray-700">{t("decks.rename")}</p>
            <div className="mt-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                {t("decks.newName")}
              </label>
              <Input
                type="text"
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                variant="bordered"
                placeholder={deck.name}
              />
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setShowRenameModal(false)}>
              {t("decks.cancel")}
            </Button>
            <Button onClick={() => void handleRenameConfirm()}>{t("decks.rename")}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={showDeleteModal} onClose={() => setShowDeleteModal(false)}>
        <div className="p-6">
          <h2 className="mb-4 text-xl font-bold text-red-600">{t("decks.deleteDeck")}</h2>
          <div className="space-y-4">
            <p className="text-gray-700">{t("decks.confirmDelete", { name: deck.name })}</p>
            <div className="mt-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                {t("decks.deleteDeck")}
              </label>
              <Input
                type="text"
                value={deleteConfirmValue}
                onChange={(event) => setDeleteConfirmValue(event.target.value)}
                variant="bordered"
                placeholder={deck.name}
              />
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setShowDeleteModal(false)}>
              {t("decks.cancel")}
            </Button>
            <Button onClick={() => void handleDeleteConfirm()}>{t("decks.deleteDeck")}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
