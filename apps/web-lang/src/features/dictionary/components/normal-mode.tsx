/**
 * Dictionary "Normal" mode: search input, result card, save-to-deck controls,
 * and force re-search. Search state hydrates from `?q=&ql=&dl=`.
 */
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";
import { Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useShallow } from "zustand/react/shallow";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Input } from "@goddonebianu/design-system/input";
import { Select } from "@goddonebianu/design-system/select";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { HStack, VStack } from "@goddonebianu/design-system/stack";

import { useDictionaryStore } from "@/features/dictionary/stores/dictionary-store";
import type { DictionarySearchParams } from "@/features/dictionary/types";
import type { Deck } from "@/features/decks/types";
import { useAuthToast } from "@/lib/use-auth-toast";
import { ApiError } from "@/lib/api";
import { callRawAction } from "@/lib/action-raw";
import { buildCardPayloadFromLookup } from "@/lib/card-payload";
import type { CreateCardResult } from "@/lib/lang-types";

import { DictionaryResult } from "./dictionary-result";

interface NormalModeProps {
  queryLang: string;
  definitionLang: string;
  decks: Deck[];
  isLoggedIn: boolean;
  searchParams: DictionarySearchParams;
}

const DECK_STORAGE_KEY = "dictionary-deck-id";

export function NormalMode({
  queryLang,
  definitionLang,
  decks,
  isLoggedIn,
  searchParams,
}: NormalModeProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { handleResultMessage } = useAuthToast();

  const {
    query,
    searchResult,
    isSearching,
    setQuery,
    search: runSearch,
    relookup,
    syncFromUrl,
  } = useDictionaryStore(
    useShallow((state) => ({
      query: state.query,
      searchResult: state.searchResult,
      isSearching: state.isSearching,
      setQuery: state.setQuery,
      search: state.search,
      relookup: state.relookup,
      syncFromUrl: state.syncFromUrl,
    }))
  );

  const [isSaving, setIsSaving] = useState(false);
  const [selectedDeckId, setSelectedDeckId] = useState<number | undefined>(undefined);

  // Restore the last-used deck once on mount (localStorage is browser-only).
  useEffect(() => {
    const saved = localStorage.getItem(DECK_STORAGE_KEY);
    const parsed = saved ? Number(saved) : undefined;
    if (parsed !== undefined && !Number.isNaN(parsed)) {
      setSelectedDeckId(parsed);
    }
  }, []);

  useEffect(() => {
    if (decks.length === 0) return;
    if (selectedDeckId === undefined || !decks.some((deck) => deck.id === selectedDeckId)) {
      setSelectedDeckId(decks[0]?.id);
    }
  }, [decks, selectedDeckId]);

  const { q, ql, dl } = searchParams;
  useEffect(() => {
    syncFromUrl({ q, ql, dl });
    if (q) void runSearch();
  }, [q, ql, dl, syncFromUrl, runSearch]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!query.trim()) return;

    void navigate({
      to: "/dictionary",
      search: { q: query, ql: queryLang, dl: definitionLang },
    });
  };

  const handleSave = async () => {
    if (!isLoggedIn) {
      toast.error(t("dictionary.pleaseLogin"));
      return;
    }
    if (decks.length === 0) {
      toast.error(t("dictionary.pleaseCreateFolder"));
      return;
    }
    if (!searchResult?.entries.length) {
      toast.error(t("dictionary.noDictionaryItemToSave"));
      return;
    }

    const deckId = selectedDeckId ?? decks[0]?.id;
    if (!deckId) {
      toast.error(t("dictionary.noDeckSelected"));
      return;
    }

    setIsSaving(true);
    try {
      const { cardType, ipa, meanings } = buildCardPayloadFromLookup(searchResult);
      const cardResult = await callRawAction<CreateCardResult>("createCard", {
        deckId,
        word: searchResult.standardForm,
        ipa,
        queryLang,
        cardType,
        meanings,
      });

      if (!cardResult.success) {
        handleResultMessage(cardResult.message, t("dictionary.saveFailed"));
        return;
      }

      const deckName = decks.find((deck) => deck.id === deckId)?.name ?? "";
      toast.success(
        t("dictionary.savedToFolder", {
          folderName: deckName,
        })
      );
    } catch (error) {
      handleResultMessage(
        error instanceof Error ? error.message : undefined,
        t("dictionary.saveFailed"),
        error instanceof ApiError ? (error.code ?? undefined) : undefined
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDictClick = (word: string) => {
    void navigate({
      to: "/dictionary",
      search: { q: word, ql: queryLang, dl: definitionLang },
    });
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="text"
          name="searchQuery"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("dictionary.searchPlaceholder")}
          variant="search"
          required
          containerClassName="flex-1"
        />
        <Button type="submit" className="rounded-full px-6 whitespace-nowrap" loading={isSearching}>
          {t("dictionary.search")}
        </Button>
      </form>

      <div className="mt-8">
        {isSearching ? (
          <VStack align="center" className="py-12">
            <Skeleton variant="circular" className="mb-3 h-8 w-8" />
            <p className="text-gray-600">{t("dictionary.searching")}</p>
          </VStack>
        ) : query && !searchResult ? (
          <div className="py-12 text-center">
            <p className="text-xl text-gray-800">{t("dictionary.noResults")}</p>
            <p className="mt-2 text-gray-600">{t("dictionary.tryOtherWords")}</p>
          </div>
        ) : searchResult ? (
          <Card padding="md">
            <DictionaryResult
              result={searchResult}
              isLoggedIn={isLoggedIn}
              onClickWord={handleDictClick}
              actions={
                <HStack align="center" gap={2} className="ml-4">
                  {isLoggedIn && decks.length > 0 && (
                    <Select
                      id="deck-select"
                      variant="bordered"
                      size="sm"
                      value={selectedDeckId ?? ""}
                      onChange={(event) => {
                        const id = Number(event.target.value);
                        setSelectedDeckId(id);
                        localStorage.setItem(DECK_STORAGE_KEY, String(id));
                      }}
                    >
                      {decks.map((deck) => (
                        <option key={deck.id} value={deck.id}>
                          {deck.name}
                        </option>
                      ))}
                    </Select>
                  )}
                  <Button
                    variant="secondary"
                    onClick={handleSave}
                    className="w-10 shrink-0"
                    title={t("dictionary.saveToFolder")}
                    aria-label={t("dictionary.saveToFolder")}
                    loading={isSaving}
                    disabled={isSaving}
                  >
                    <Plus />
                  </Button>
                </HStack>
              }
            />

            <div className="mt-4 border-t border-gray-200 pt-4">
              <Button
                variant="secondary"
                onClick={() => void relookup()}
                className="text-sm"
                loading={isSearching}
              >
                <RefreshCw className="h-4 w-4" />
                {t("dictionary.relookup")}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="py-12 text-center">
            <p className="mb-2 text-xl text-gray-800">{t("dictionary.welcomeTitle")}</p>
            <p className="text-gray-600">{t("dictionary.welcomeHint")}</p>
          </div>
        )}
      </div>
    </>
  );
}
