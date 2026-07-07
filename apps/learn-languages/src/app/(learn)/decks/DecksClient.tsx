"use client";

import { Layers, Plus, Heart, Search, ArrowUpDown } from "lucide-react";
import { Button } from "@/design-system/button";
import { Skeleton } from "@/design-system/skeleton";
import { VStack, HStack } from "@/design-system/stack";
import { Modal } from "@/design-system/modal";
import { Input } from "@/design-system/input";
import { IconButton } from "@/design-system/icon-button";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { PageLayout } from "@/components/ui/PageLayout";
import { PageHeader } from "@/components/ui/PageHeader";
import { CardList } from "@/components/ui/CardList";
import {
  actionCreateDeck,
  actionGetDecksByUserId,
  actionGetDeckById,
  actionReorderDecks,
  actionGetPublicDecks,
  actionSearchPublicDecks,
} from "@/modules/deck/deck-action";
import {
  actionCheckDeckFavorites,
  actionGetUserFavoriteDecks,
} from "@/modules/deck/deck-favorite-action";
import type { ActionOutputDeck, ActionOutputPublicDeck, ActionOutputUserFavoriteDeck } from "@/modules/deck/deck-action-dto";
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
import { PublicDeckCard, type FavoriteState } from "./PublicDeckCard";
import { FavoriteCard } from "./FavoriteCard";
import { LoginPrompt } from "./LoginPrompt";
import { authClient } from "@/lib/auth/auth-client";
import { useCapabilityStore, type CapabilityState } from "@/lib/capability/capability-store";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DecksClientProps {
  userId: string | null;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function DecksClient({ userId }: DecksClientProps) {
  const dt = useTranslations("decks");

  // Tab
  const [tab, setTab] = useState<"my" | "explore" | "favorites">(userId ? "my" : "explore");
  const noSignup = !useCapabilityStore((s: CapabilityState) => s.has("signup"));
  const { data: session } = authClient.useSession();
  const currentUserId = noSignup ? undefined : (userId || session?.user?.id);

  // My Decks state
  const [myDecks, setMyDecks] = useState<ActionOutputDeck[]>([]);
  const [myLoading, setMyLoading] = useState(false);
  const [myLoaded, setMyLoaded] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");

  // Explore state
  const [publicDecks, setPublicDecks] = useState<ActionOutputPublicDeck[]>([]);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [exploreLoaded, setExploreLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortByFavorites, setSortByFavorites] = useState(false);
  const [favoritesMap, setFavoritesMap] = useState<Record<number, FavoriteState>>({});

  // Favorites state
  const [favorites, setFavorites] = useState<ActionOutputUserFavoriteDeck[]>([]);
  const [favLoading, setFavLoading] = useState(false);
  const [favLoaded, setFavLoaded] = useState(false);

  // ── DnD sensors (my tab only) ───────────────────────────────────────────────

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (tab !== "my" || myLoaded || !currentUserId) return;
    let cancelled = false;
    (async () => {
      setMyLoading(true);
      const result = await actionGetDecksByUserId({ userId: currentUserId });
      if (cancelled) return;
      if (result.success && result.data) {
        setMyDecks(result.data.filter((d) => !d.source));
      }
      setMyLoading(false);
      setMyLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [tab, myLoaded, currentUserId]);

  useEffect(() => {
    if (tab !== "explore" || exploreLoaded) return;
    let cancelled = false;
    (async () => {
      setExploreLoading(true);
      const result = await actionGetPublicDecks();
      if (cancelled) return;
      if (result.success && result.data) {
        const filtered = result.data.filter((d) => !d.source);
        setPublicDecks(filtered);
        if (currentUserId && filtered.length > 0) {
          actionCheckDeckFavorites({ deckIds: filtered.map((d) => d.id) }).then((r) => {
            if (r.success && r.data) setFavoritesMap((prev) => ({ ...prev, ...r.data }));
          }).catch(() => {});
        }
      }
      setExploreLoading(false);
      setExploreLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [tab, exploreLoaded, currentUserId]);

  useEffect(() => {
    if (tab !== "favorites" || favLoaded || !currentUserId) return;
    let cancelled = false;
    (async () => {
      setFavLoading(true);
      const result = await actionGetUserFavoriteDecks();
      if (cancelled) return;
      if (result.success && result.data) {
        setFavorites(result.data.filter((f) => !f.source));
      }
      setFavLoading(false);
      setFavLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [tab, favLoaded, currentUserId]);

  // ── My Decks handlers ───────────────────────────────────────────────────────

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = myDecks.findIndex((d) => d.id === active.id);
    const newIndex = myDecks.findIndex((d) => d.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const newOrder = [...myDecks];
    const [moved] = newOrder.splice(oldIndex, 1);
    newOrder.splice(newIndex, 0, moved);
    setMyDecks(newOrder);
    const result = await actionReorderDecks({ deckIds: newOrder.map((d) => d.id) });
    if (!result.success) { toast.error(result.message); setMyLoaded(false); }
  };

  const handleUpdateDeck = (deckId: number, updates: Partial<ActionOutputDeck>) => {
    setMyDecks((prev) => prev.map((d) => (d.id === deckId ? { ...d, ...updates } : d)));
  };

  const handleDeleteDeck = (deckId: number) => {
    setMyDecks((prev) => prev.filter((d) => d.id !== deckId));
  };

  const handleCreateDeckConfirm = async () => {
    if (!newDeckName?.trim()) return;
    const result = await actionCreateDeck({ name: newDeckName.trim() });
    if (result.success && result.deckId) {
      const deckResult = await actionGetDeckById({ deckId: result.deckId });
      if (deckResult.success && deckResult.data) {
        setMyDecks((prev) => [...prev, deckResult.data!]);
      }
    } else { toast.error(result.message); }
    setShowCreateModal(false);
    setNewDeckName("");
  };

  // ── Explore handlers ────────────────────────────────────────────────────────

  const handleSearch = async () => {
    if (!searchQuery.trim()) { setExploreLoaded(false); return; }
    setExploreLoading(true);
    const result = await actionSearchPublicDecks({ query: searchQuery.trim() });
    if (result.success && result.data) {
      setPublicDecks(result.data.filter((d) => !d.source));
    }
    setExploreLoading(false);
  };

  const handleUpdateFavorite = (deckId: number, isFavorited: boolean, favoriteCount: number) => {
    setPublicDecks((prev) => prev.map((d) => (d.id === deckId ? { ...d, favoriteCount } : d)));
    setFavoritesMap((prev) => ({ ...prev, [deckId]: { isFavorited, favoriteCount } }));
  };

  const sortedPublicDecks = sortByFavorites
    ? [...publicDecks].sort((a, b) => b.favoriteCount - a.favoriteCount)
    : publicDecks;

  // ── Favorites handlers ──────────────────────────────────────────────────────

  const handleRemoveFavorite = (deckId: number) => {
    setFavorites((prev) => prev.filter((f) => f.id !== deckId));
  };

  // ── Render helpers ──────────────────────────────────────────────────────────

  const renderExploreContent = () => {
    if (exploreLoading && !exploreLoaded) {
      return (
        <div className="p-8 text-center">
          <Skeleton variant="circular" className="mx-auto mb-3 h-8 w-8" />
          <p className="text-sm text-gray-500">{dt("loading")}</p>
        </div>
      );
    }
    return (
      <>
        <HStack align="center" gap={2} className="mb-4">
          <Input
            variant="bordered" value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder={dt("searchPlaceholder")}
            leftIcon={<Search size={18} />}
            containerClassName="flex-1"
          />
          <IconButton
            onClick={() => setSortByFavorites((p) => !p)}
            title={sortByFavorites ? dt("sortByFavoritesActive") : dt("sortByFavorites")}
            className={`rounded-full ${sortByFavorites ? "bg-primary-100 text-primary-600 hover:bg-primary-200" : ""}`}
          >
            <ArrowUpDown size={18} />
          </IconButton>
          <IconButton className="rounded-full" onClick={handleSearch}>
            <Search size={18} />
          </IconButton>
        </HStack>
        {sortedPublicDecks.length === 0 ? (
          <div className="py-8 text-center text-gray-400">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
              <Layers size={24} className="text-gray-400" />
            </div>
            <p className="text-sm">{dt("noDecks")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sortedPublicDecks.map((deck) => (
              <PublicDeckCard
                key={deck.id} deck={deck} currentUserId={currentUserId}
                favoriteState={favoritesMap[deck.id]} onUpdateFavorite={handleUpdateFavorite}
              />
            ))}
          </div>
        )}
      </>
    );
  };

  const renderFavoritesContent = () => {
    if (!currentUserId) return <LoginPrompt tab="favorites" />;
    if (favLoading && !favLoaded) {
      return (
        <VStack align="center" className="p-8">
          <Skeleton variant="circular" className="h-8 w-8" />
          <p className="text-sm text-gray-500">{dt("loading")}</p>
        </VStack>
      );
    }
    if (favorites.length === 0) {
      return (
        <div className="py-8 text-center text-gray-400">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
            <Heart size={24} className="text-gray-400" />
          </div>
          <p className="text-sm">{dt("noFavorites")}</p>
        </div>
      );
    }
    return favorites.map((fav) => (
      <FavoriteCard key={fav.id} favorite={fav} onRemoveFavorite={handleRemoveFavorite} />
    ));
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <>
      <PageLayout>
        <PageHeader title={dt("title")} subtitle={dt("subtitle")} />

        {/* Tab bar */}
        <div className="mb-4 flex items-center gap-2">
          <Button variant={tab === "my" ? "primary" : "light"} size="sm" onClick={() => setTab("my")}>
            {dt("myDecks")}
          </Button>
          <Button variant={tab === "explore" ? "primary" : "light"} size="sm" onClick={() => setTab("explore")}>
            {dt("exploreTab")}
          </Button>
          <Button variant={tab === "favorites" ? "primary" : "light"} size="sm" onClick={() => setTab("favorites")}>
            {dt("favoritesTab")}
          </Button>
        </div>

        {/* My Decks tab */}
        {tab === "my" && (
          <>
            {!currentUserId ? (
              <LoginPrompt tab="my" />
            ) : (
              <>
                <div className="mb-4 flex gap-2">
                  <Button variant="light" onClick={() => setShowCreateModal(true)}>
                    <Plus size={18} />{dt("newDeck")}
                  </Button>
                </div>
                <CardList>
                  {myLoading && !myLoaded ? (
                    <VStack align="center" className="p-8">
                      <Skeleton variant="circular" className="mb-3 h-8 w-8" />
                      <p className="text-sm text-gray-500">{dt("loading")}</p>
                    </VStack>
                  ) : myDecks.length === 0 ? (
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
              </>
            )}
          </>
        )}

        {/* Explore tab */}
        {tab === "explore" && renderExploreContent()}

        {/* Favorites tab */}
        {tab === "favorites" && <CardList>{renderFavoritesContent()}</CardList>}
      </PageLayout>

      {/* Create Deck Modal */}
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
