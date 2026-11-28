import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, GripVertical, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Button } from "@goddonebianu/design-system/button";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Modal } from "@goddonebianu/design-system/modal";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { VStack } from "@goddonebianu/design-system/stack";

import { CardList } from "@/components/card-list";
import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { useAuthToast } from "@/lib/use-auth-toast";
import type { Card } from "@/features/cards/types";
import { loadAllCards } from "@/features/cards/lib/load-all-cards";
import { useBatchedCards } from "@/features/cards/hooks/use-batched-cards";
import { CardItem } from "@/features/cards/components/card-item";
import { AddCardModal } from "@/features/cards/components/add-card-modal";
import type { Deck } from "@/features/decks/types";

function SortableCardItem({
  card,
  isReadOnly,
  onDel,
  onUpdated,
}: {
  card: Card;
  isReadOnly: boolean;
  onDel: () => void;
  onUpdated: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <CardItem
        card={card}
        isReadOnly={isReadOnly}
        onDel={onDel}
        onUpdated={onUpdated}
        dragHandle={
          isReadOnly ? undefined : (
            <div
              className="cursor-grab px-2 text-gray-300 hover:text-gray-500 active:cursor-grabbing"
              {...attributes}
              {...listeners}
            >
              <GripVertical size={16} />
            </div>
          )
        }
      />
    </div>
  );
}

interface DeckDetailClientProps {
  deck: Deck;
  isReadOnly: boolean;
}

export function DeckDetailClient({ deck, isReadOnly }: DeckDetailClientProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { t: tCommon } = useTranslation();
  const { handleError, handleResultMessage } = useAuthToast();

  const {
    cards: batchedCards,
    loaded,
    total,
    isLoading,
    error: cardsError,
    progress,
  } = useBatchedCards(deck.id, true);
  const [cards, setCards] = useState<Card[]>([]);
  const [openAddModal, setOpenAddModal] = useState(false);
  const [showDeleteDeckConfirm, setShowDeleteDeckConfirm] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (!isLoading) setCards(batchedCards);
  }, [isLoading, batchedCards]);

  useEffect(() => {
    if (cardsError) toast.error(cardsError);
  }, [cardsError]);

  const refreshCards = async () => {
    try {
      const data = await loadAllCards(deck.id, true);
      if (data) {
        setCards(data);
      } else {
        toast.error(t("common.loadFailed"));
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    if (isReadOnly) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = cards.findIndex((card) => card.id === active.id);
    const newIndex = cards.findIndex((card) => card.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const newCards = [...cards];
    const [moved] = newCards.splice(oldIndex, 1);
    if (!moved) return;
    newCards.splice(newIndex, 0, moved);
    setCards(newCards);

    try {
      const result = await callAction("reorderCards", {
        deckId: deck.id,
        cardIds: newCards.map((card) => card.id),
      });
      if (!result.success) {
        handleResultMessage(result.message);
        await refreshCards();
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
      await refreshCards();
    }
  };

  const handleDeleteDeck = async () => {
    try {
      const result = await callAction("deleteDeck", { deckId: deck.id });
      if (result.success) {
        toast.success(result.message);
        navigate({ to: "/decks" });
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, tCommon("common.unknownError"));
    }
    setShowDeleteDeckConfirm(false);
  };

  return (
    <>
      <div className="mb-6">
        <Button
          variant="link"
          onClick={() => navigate({ to: "/decks" })}
          className="mb-4 flex items-center gap-2"
        >
          <ArrowLeft size={16} />
          <span className="text-sm">{t("deck_id.back")}</span>
        </Button>

        <div className="flex items-center justify-between">
          <div>
            <h1 className="mb-1 text-2xl font-bold text-gray-800 md:text-3xl">{deck.name}</h1>
            <p className="text-sm text-gray-500">
              {t("deck_id.itemsCount", { count: cards.length })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="default" href={`/memorize?deck_id=${deck.id}`}>
              {t("deck_id.memorize")}
            </Button>
            {!isReadOnly && (
              <>
                <IconButton className="rounded-full" onClick={() => setOpenAddModal(true)}>
                  <Plus size={18} className="text-gray-700" />
                </IconButton>
                <IconButton
                  className="rounded-full text-gray-400 hover:bg-red-50 hover:text-red-500"
                  onClick={() => setShowDeleteDeckConfirm(true)}
                >
                  <Trash2 size={18} />
                </IconButton>
              </>
            )}
          </div>
        </div>
      </div>

      <CardList>
        {isLoading ? (
          <VStack align="center" gap={4} className="p-8">
            <Skeleton variant="circular" className="h-8 w-8" />
            <p className="text-sm text-gray-600">
              {t("deck_id.loadingProgress", { loaded, total })}
            </p>
            <div className="h-2 w-64 overflow-hidden rounded-full bg-primary-200">
              <div
                className="h-full rounded-full bg-primary-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </VStack>
        ) : cards.length === 0 ? (
          <EmptyState title={t("deck_id.noCards")} />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={cards.map((card) => card.id)}
              strategy={verticalListSortingStrategy}
            >
              {cards.map((card) => (
                <SortableCardItem
                  key={card.id}
                  card={card}
                  isReadOnly={isReadOnly}
                  onDel={() => void refreshCards()}
                  onUpdated={() => void refreshCards()}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </CardList>

      <AddCardModal
        isOpen={openAddModal}
        onClose={() => setOpenAddModal(false)}
        deckId={deck.id}
        onAdded={() => void refreshCards()}
      />

      <Modal open={showDeleteDeckConfirm} onClose={() => setShowDeleteDeckConfirm(false)} size="sm">
        <div className="p-4">
          <p className="mb-4 text-gray-700">{t("deck_id.deleteDeckConfirm")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowDeleteDeckConfirm(false)}>
              {t("deck_id.cancel")}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleDeleteDeck()}>
              {t("deck_id.delete")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
