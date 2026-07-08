"use client";

import { useCallback, useState } from "react";
import { Layers, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/design-system/button";
import { Input } from "@/design-system/input";
import { Modal } from "@/design-system/modal";
import { Skeleton } from "@/design-system/skeleton";
import { VStack } from "@/design-system/stack";
import { CardList } from "@/components/ui/CardList";
import {
  actionCreateDeck,
  actionGetDeckById,
  actionGetDecksByUserId,
  actionReorderDecks,
} from "@/modules/deck/deck-action";
import type { ActionOutputDeck } from "@/modules/deck/deck-action-dto";
import {
  DndContext,
  closestCenter,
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
import { SortableDeckCard } from "./DeckCard";
import { useDecksTabData } from "./useDecksTabData";

interface MyDecksTabProps {
  tab: string;
  currentUserId: string;
}

export function MyDecksTab({ tab, currentUserId }: MyDecksTabProps) {
  const dt = useTranslations("decks");

  const loader = useCallback(
    () => actionGetDecksByUserId({ userId: currentUserId }),
    [currentUserId],
  );

  const {
    data: myDecks,
    loading: myLoading,
    loaded: myLoaded,
    setData: setMyDecks,
    reload,
  } = useDecksTabData<ActionOutputDeck[]>(tab, "my", loader);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !myDecks) return;
    const oldIndex = myDecks.findIndex((d) => d.id === active.id);
    const newIndex = myDecks.findIndex((d) => d.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const newOrder = [...myDecks];
    const [moved] = newOrder.splice(oldIndex, 1);
    newOrder.splice(newIndex, 0, moved);
    setMyDecks(newOrder);
    const result = await actionReorderDecks({ deckIds: newOrder.map((d) => d.id) });
    if (!result.success) {
      toast.error(result.message);
      reload();
    }
  };

  const handleUpdateDeck = (deckId: number, updates: Partial<ActionOutputDeck>) => {
    setMyDecks((prev) => (prev ? prev.map((d) => (d.id === deckId ? { ...d, ...updates } : d)) : prev));
  };

  const handleDeleteDeck = (deckId: number) => {
    setMyDecks((prev) => (prev ? prev.filter((d) => d.id !== deckId) : prev));
  };

  const handleCreateDeckConfirm = async () => {
    if (!newDeckName?.trim()) return;
    const result = await actionCreateDeck({ name: newDeckName.trim() });
    if (result.success && result.deckId) {
      const deckResult = await actionGetDeckById({ deckId: result.deckId });
      if (deckResult.success && deckResult.data) {
        const newDeck = deckResult.data;
        setMyDecks((prev) => (prev ? [...prev, newDeck] : [newDeck]));
      }
    } else {
      toast.error(result.message);
    }
    setShowCreateModal(false);
    setNewDeckName("");
  };

  return (
    <>
      <div className="mb-4 flex gap-2">
        <Button variant="light" onClick={() => setShowCreateModal(true)}>
          <Plus size={18} />
          {dt("newDeck")}
        </Button>
      </div>
      <CardList>
        {myLoading && !myLoaded ? (
          <VStack align="center" className="p-8">
            <Skeleton variant="circular" className="mb-3 h-8 w-8" />
            <p className="text-sm text-gray-500">{dt("loading")}</p>
          </VStack>
        ) : !myDecks || myDecks.length === 0 ? (
          <div className="py-8 text-center text-gray-400">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
              <Layers size={24} className="text-gray-400" />
            </div>
            <p className="text-sm">{dt("noDecksYet")}</p>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={myDecks.map((d) => d.id)} strategy={verticalListSortingStrategy}>
              {myDecks.map((deck) => (
                <SortableDeckCard key={deck.id} deck={deck} onUpdateDeck={handleUpdateDeck} onDeleteDeck={handleDeleteDeck} />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </CardList>

      <Modal open={showCreateModal} onClose={() => setShowCreateModal(false)}>
        <div className="p-6">
          <h2 className="mb-4 text-xl font-bold">{dt("createDeck")}</h2>
          <div className="space-y-4">
            <p className="text-gray-700">{dt("create")}</p>
            <div className="mt-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">{dt("enterDeckName")}</label>
              <Input type="text" value={newDeckName} onChange={(e) => setNewDeckName(e.target.value)} variant="bordered" placeholder={dt("enterDeckName")} />
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="light" onClick={() => setShowCreateModal(false)}>{dt("cancel")}</Button>
            <Button onClick={handleCreateDeckConfirm}>{dt("create")}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
