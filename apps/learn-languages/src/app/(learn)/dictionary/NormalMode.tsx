"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useDictionaryStore } from "./stores/dictionaryStore";
import { useShallow } from "zustand/react/shallow";
import { DictionaryResult } from "./DictionaryResult";
import { actionCreateCard } from "@/modules/card/card-action";
import type { ActionOutputDeck } from "@/modules/deck/deck-action-dto";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Input } from "@goddonebianu/design-system/input";
import { Select } from "@goddonebianu/design-system/select";
import { HStack, VStack } from "@goddonebianu/design-system/stack";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { buildCardPayloadFromLookup, buildDictionaryUrl } from "@/utils/dictionary";
import { useAuthToast } from "@/hooks/useAuthToast";

interface NormalModeProps {
  queryLang: string;
  definitionLang: string;
  decks: ActionOutputDeck[];
  isLoggedIn: boolean;
}

export function NormalMode({ queryLang, definitionLang, decks, isLoggedIn }: NormalModeProps) {
  const t = useTranslations("dictionary");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { handleResultMessage } = useAuthToast();

  const { query, searchResult, isSearching, setQuery, search, relookup, syncFromUrl } =
    useDictionaryStore(
      useShallow((s) => ({
        query: s.query,
        searchResult: s.searchResult,
        isSearching: s.isSearching,
        setQuery: s.setQuery,
        search: s.search,
        relookup: s.relookup,
        syncFromUrl: s.syncFromUrl,
      }))
    );

  const [isSaving, setIsSaving] = useState(false);
  const [selectedDeckId, setSelectedDeckId] = useState<number | undefined>(undefined);

  // 仅挂载时做一次 hydrate —— localStorage 访问不能放在 useState 的惰性
  // 初始化里（项目规则：浏览器 API 只能在 effect/handler 内使用）。
  useEffect(() => {
    const saved = localStorage.getItem("dictionary-deck-id");
    const parsed = saved ? Number(saved) : undefined;
    if (parsed !== undefined && !Number.isNaN(parsed)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore deck selection from localStorage on mount
      setSelectedDeckId(parsed);
    }
  }, []);

  useEffect(() => {
    if (decks.length === 0) return;
    if (selectedDeckId === undefined || !decks.some((d) => d.id === selectedDeckId)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- fallback to first deck when selection invalid
      setSelectedDeckId(decks[0].id);
    }
  }, [decks, selectedDeckId]);

  useEffect(() => {
    const q = searchParams.get("q") || undefined;
    const ql = searchParams.get("ql") || undefined;
    const dl = searchParams.get("dl") || undefined;

    syncFromUrl({ q, ql, dl });

    if (q) {
      search();
    }
  }, [searchParams, syncFromUrl, search]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!query.trim()) return;

    const params = new URLSearchParams({
      q: query,
      ql: queryLang,
      dl: definitionLang,
    });

    router.push(`/dictionary?${params.toString()}`);
  };

  const handleSave = async () => {
    if (!isLoggedIn) {
      toast.error(t("pleaseLogin"));
      return;
    }
    if (decks.length === 0) {
      toast.error(t("pleaseCreateFolder"));
      return;
    }
    if (!searchResult?.entries?.length) {
      toast.error(t("noDictionaryItemToSave"));
      return;
    }

    const deckId = selectedDeckId ?? decks[0]?.id;

    if (!deckId) {
      toast.error(t("noDeckSelected"));
      return;
    }

    setIsSaving(true);

    try {
      const { cardType, ipa, meanings } = buildCardPayloadFromLookup(searchResult);

      const cardResult = await actionCreateCard({
        deckId,
        word: searchResult.standardForm,
        ipa,
        queryLang,
        cardType,
        meanings,
      });

      if (!cardResult.success) {
        handleResultMessage(cardResult.message, t("saveFailed"));
        setIsSaving(false);
        return;
      }

      const deckName = decks.find((d) => d.id === deckId)?.name ?? "";
      toast.success(t("savedToFolder", { folderName: deckName }));
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDictClick = (word: string) => {
    router.push(buildDictionaryUrl(word, queryLang, definitionLang));
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="text"
          name="searchQuery"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          variant="search"
          required
          containerClassName="flex-1"
        />
        <Button
          variant="secondary"
          type="submit"
          className="rounded-full px-6 whitespace-nowrap"
          loading={isSearching}
        >
          {t("search")}
        </Button>
      </form>

      <div className="mt-8">
        {isSearching ? (
          <VStack align="center" className="py-12">
            <Skeleton variant="circular" className="mb-3 h-8 w-8" />
            <p className="text-gray-600">{t("searching")}</p>
          </VStack>
        ) : query && !searchResult ? (
          <div className="py-12 text-center">
            <p className="text-xl text-gray-800">{t("noResults")}</p>
            <p className="mt-2 text-gray-600">{t("tryOtherWords")}</p>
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
                      value={selectedDeckId}
                      onChange={(e) => {
                        const id = Number(e.target.value);
                        setSelectedDeckId(id);
                        localStorage.setItem("dictionary-deck-id", String(id));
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
                    title={t("saveToFolder")}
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
                onClick={relookup}
                className="text-sm"
                loading={isSearching}
              >
                <RefreshCw className="h-4 w-4" />
                {t("relookup")}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="py-12 text-center">
            <p className="mb-2 text-xl text-gray-800">{t("welcomeTitle")}</p>
            <p className="text-gray-600">{t("welcomeHint")}</p>
          </div>
        )}
      </div>
    </>
  );
}
