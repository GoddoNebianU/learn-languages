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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Layers, Plus } from "lucide-react";
import { useState } from "react";
import { t } from "@/lib/i18n";

import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Input } from "@/ui/input";
import { Modal } from "@/ui/modal";
import { Skeleton } from "@/ui/skeleton";
import { VStack } from "@/ui/stack";

import { CardList } from "@/components/card-list";
import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { handleError, handleResultMessage } from "@/lib/auth-toast";
import { deckListSchema, type Deck } from "@/features/decks/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SortableDeckCard } from "@/features/decks/components/deck-card";

interface MyDecksTabProps {
  tab: string;
  currentUserId: string;
}

export function MyDecksTab({ tab, currentUserId }: MyDecksTabProps) {
  const client = useQueryClient();
  const queryKey = ["myDecks", currentUserId];
  const {
    data: myDecks,
    isLoading,
    isError,
    refetch: reload,
  } = useQuery({
    queryKey,
    enabled: tab === "my",
    queryFn: async () => {
      const result = await callAction("getMyDecks");
      const rows = parseActionData(deckListSchema, result);
      if (!rows) throw new Error(result.message);
      return rows;
    },
  });
  function setMyDecks(update: Deck[] | ((prev: Deck[] | undefined) => Deck[] | undefined)) {
    client.setQueryData<Deck[]>(queryKey, update);
  }
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !myDecks) return;
    const oldIndex = myDecks.findIndex((deck) => deck.id === active.id);
    const newIndex = myDecks.findIndex((deck) => deck.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const newOrder = [...myDecks];
    const [moved] = newOrder.splice(oldIndex, 1);
    if (!moved) return;
    newOrder.splice(newIndex, 0, moved);
    setMyDecks(newOrder);

    try {
      const result = await callAction("reorderDecks", {
        deckIds: newOrder.map((deck) => deck.id),
      });
      if (!result.success) {
        handleResultMessage(result.message);
        reload();
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
      reload();
    }
  };

  const handleUpdateDeck = (deckId: number, updates: Partial<Deck>) => {
    setMyDecks((prev) =>
      prev ? prev.map((deck) => (deck.id === deckId ? { ...deck, ...updates } : deck)) : prev
    );
  };

  const handleDeleteDeck = (deckId: number) => {
    setMyDecks((prev) => (prev ? prev.filter((deck) => deck.id !== deckId) : prev));
  };

  const handleCreateDeckConfirm = async () => {
    if (!newDeckName.trim()) return;
    try {
      const result = await callAction("createDeck", { name: newDeckName.trim() });
      if (result.success) {
        await reload();
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    }
    setShowCreateModal(false);
    setNewDeckName("");
  };

  return (
    <>
      <div className="mb-4 flex gap-2">
        <Button variant="secondary" onClick={() => setShowCreateModal(true)}>
          <Plus size={18} />
          {t("decks.newDeck")}
        </Button>
      </div>
      <CardList>
        {isError ? (
          <p role="alert">{t("common.loadFailed")}</p>
        ) : isLoading ? (
          <VStack align="center" className="p-8">
            <Skeleton variant="circular" className="mb-3 h-8 w-8" />
            <p className="text-sm text-gray-500">{t("decks.loading")}</p>
          </VStack>
        ) : !myDecks || myDecks.length === 0 ? (
          <EmptyState
            icon={<Layers size={24} className="text-gray-400" />}
            title={t("decks.noDecksYet")}
          />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={myDecks.map((deck) => deck.id)}
              strategy={verticalListSortingStrategy}
            >
              {myDecks.map((deck) => (
                <SortableDeckCard
                  key={deck.id}
                  deck={deck}
                  onUpdateDeck={handleUpdateDeck}
                  onDeleteDeck={handleDeleteDeck}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </CardList>

      <Modal open={showCreateModal} onClose={() => setShowCreateModal(false)}>
        <div className="p-6">
          <h2 className="mb-4 text-xl font-bold">{t("decks.createDeck")}</h2>
          <div className="space-y-4">
            <p className="text-gray-700">{t("decks.create")}</p>
            <div className="mt-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                {t("decks.enterDeckName")}
              </label>
              <Input
                type="text"
                value={newDeckName}
                onChange={(event) => setNewDeckName(event.target.value)}
                variant="bordered"
                placeholder={t("decks.enterDeckName")}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void handleCreateDeckConfirm();
                }}
              />
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
              {t("decks.cancel")}
            </Button>
            <Button onClick={() => void handleCreateDeckConfirm()}>{t("decks.create")}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
